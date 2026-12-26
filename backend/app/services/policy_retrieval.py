from __future__ import annotations

import math
import re
from collections import Counter
from typing import Dict, List, Optional, Tuple

from app.models.schemas import CaseDocument, DocumentPage, DocumentType, PolicyClause

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
    "shall", "may", "not", "all", "any", "under", "into", "when", "only", "have",
    "has", "had", "will", "per", "such", "also", "been", "being", "than", "then",
}

CLAUSE_HEADER_RE = re.compile(
    r"^(Clause\s+\d+(?:\.\d+)*\s*[—–\-:]?\s*[^\n]+|SECTION\s+\d+\s*[—–\-:]?\s*[^\n]+)",
    re.IGNORECASE,
)


def tokenize(text: str) -> List[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return [t for t in tokens if len(t) > 1 and t not in STOPWORDS]


def extract_policy_sections(
    documents: List[CaseDocument],
    document_pages: Dict[str, List[DocumentPage]],
) -> List[PolicyClause]:
    """Parse policy documents into heading-aware sections preserving exact page numbers."""
    clauses: List[PolicyClause] = []
    policy_docs = [
        d for d in documents
        if d.doc_type in (
            DocumentType.INSURANCE_POLICY,
            DocumentType.POLICY_SCHEDULE,
            DocumentType.CUSTOMER_INFO_SHEET,
        )
    ]
    # Fallback: if no doc was classified as policy yet, scan all docs with "clause"
    if not policy_docs:
        policy_docs = documents

    for doc in policy_docs:
        pages = document_pages.get(doc.document_id, [])
        for page in pages:
            lines = [ln.strip() for ln in page.text.splitlines() if ln.strip()]
            idx = 0
            while idx < len(lines):
                line = lines[idx]
                match = CLAUSE_HEADER_RE.match(line)
                if match and line.lower().startswith("clause"):
                    heading = line
                    num_match = re.search(r"Clause\s+(\d+(?:\.\d+)*)", line, re.IGNORECASE)
                    clause_num = f"Clause {num_match.group(1)}" if num_match else None
                    body_lines: List[str] = []
                    j = idx + 1
                    while j < len(lines):
                        nxt = lines[j]
                        if CLAUSE_HEADER_RE.match(nxt) or nxt.lower().startswith("endorsement note:"):
                            break
                        body_lines.append(nxt)
                        j += 1
                    exact_text = " ".join(body_lines).strip()
                    if exact_text:
                        clauses.append(
                            PolicyClause(
                                heading=heading,
                                clause_number=clause_num,
                                exact_text=exact_text,
                                document_id=doc.document_id,
                                document_name=doc.filename,
                                page_number=page.page_number,
                                context_snippet=f"{heading}: {exact_text[:280]}",
                            )
                        )
                    idx = j
                else:
                    idx += 1

    return clauses


def retrieve_policy_clauses(
    query: str,
    clauses: List[PolicyClause],
    top_k: int = 5,
) -> List[PolicyClause]:
    """Lightweight BM25-inspired lexical retrieval over extracted policy clauses."""
    if not clauses or not query.strip():
        return clauses[:top_k]

    query_tokens = tokenize(query)
    if not query_tokens:
        return clauses[:top_k]

    docs_tokens = [tokenize(f"{c.heading} {c.clause_number or ''} {c.exact_text}") for c in clauses]
    n_docs = len(docs_tokens)
    avg_dl = sum(len(dt) for dt in docs_tokens) / max(n_docs, 1)

    df: Counter[str] = Counter()
    for dt in docs_tokens:
        for tok in set(dt):
            df[tok] += 1

    k1 = 1.5
    b = 0.75
    scored: List[Tuple[float, PolicyClause]] = []

    q_lower = query.lower()
    for clause, dt in zip(clauses, docs_tokens):
        tf = Counter(dt)
        dl = len(dt)
        score = 0.0
        for qt in query_tokens:
            if tf[qt] == 0:
                continue
            idf = math.log((n_docs - df[qt] + 0.5) / (df[qt] + 0.5) + 1.0)
            denom = tf[qt] + k1 * (1 - b + b * dl / max(avg_dl, 1.0))
            score += idf * (tf[qt] * (k1 + 1)) / max(denom, 1e-6)
        if clause.clause_number and clause.clause_number.lower() in q_lower:
            score += 5.0
        scored.append((score, clause))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    results: List[PolicyClause] = []
    for score, clause in scored[:top_k]:
        c_copy = clause.model_copy(deep=True)
        c_copy.relevance_score = round(score, 3)
        results.append(c_copy)
    return results
