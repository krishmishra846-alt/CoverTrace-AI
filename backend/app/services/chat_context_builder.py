from __future__ import annotations

from typing import Any, Dict, Optional

from app.models.schemas import CaseRecord
from app.services.audit_rules import fmt_inr


def build_trusted_chat_context(case: Optional[CaseRecord]) -> Dict[str, Any]:
    """Build a concise, canonical, untrusted-injection-safe case context for Talk to CoverTrace.
    Never invents missing values or substitutes 0 / em-dash for unknown data.
    """
    if not case:
        return {
            "has_case": False,
            "note": "No active case selected. Answer general health-insurance questions clearly without inventing case data.",
        }

    verified_facts = []
    ai_extracted_facts = []
    missing_facts = []

    for f in case.extracted_facts:
        if not f.value:
            missing_facts.append(f.label)
            continue
        item = {
            "label": f.label,
            "value": f.value,
            "source": f"{f.document_name} (p.{f.page_number})" if f.document_name and f.page_number else None,
        }
        if f.verification_status in ("user_verified", "user_corrected"):
            verified_facts.append(item)
        else:
            ai_extracted_facts.append(item)

    fin = case.financial_summary
    financial_snapshot = None
    if fin:
        financial_snapshot = {
            "billed_amount": fmt_inr(fin.billed_amount) if fin.billed_amount else "Not available yet",
            "approved_amount": fmt_inr(fin.approved_amount) if fin.approved_amount else "Not available yet",
            "difference_to_explain": fmt_inr(fin.total_difference) if fin.total_difference else "Not available yet",
            "checks": [
                {"label": c.label, "formula": c.formula, "classification": c.classification}
                for c in fin.checks[:5]
            ],
        }

    findings_ctx = [
        {
            "finding_id": f.finding_id,
            "title": f.title,
            "status": f.status.value,
            "amount": fmt_inr(f.amount_inr) if f.amount_inr else None,
            "explanation": f.explanation,
            "insurer_reason": f.insurer_reason,
            "policy_reference": f.policy_reference,
            "citations": [
                f"{e.document_name} p.{e.page_number}: \"{e.quote[:160]}\""
                for e in f.supporting_evidence[:2]
            ],
            "counterargument": f.challenge.strongest_counterargument if f.challenge else None,
            "recommended_next_action": f.recommended_next_action,
        }
        for f in case.findings
    ]

    clauses_ctx = [
        {
            "clause_number": c.clause_number,
            "heading": c.heading,
            "source": f"{c.document_name} p.{c.page_number}",
            "exact_text": c.exact_text[:280],
        }
        for c in case.policy_clauses[:6]
    ]

    gaps_ctx = [
        {"title": g.title, "importance": g.importance, "reason": g.reason}
        for g in case.evidence_gaps[:6]
    ]

    return {
        "has_case": True,
        "case_id": case.case_id,
        "title": case.title,
        "workspace_mode": case.workspace_mode.value,
        "is_fictional_demo": case.is_sample,
        "case_status": case.case_status.value,
        "audit_completed": len(case.findings) > 0,
        "documents": [
            {"filename": d.filename, "doc_type": d.doc_type.value, "pages": d.page_count}
            for d in case.documents
        ],
        "verified_facts": verified_facts,
        "ai_extracted_facts": ai_extracted_facts,
        "missing_facts": missing_facts,
        "financial_snapshot": financial_snapshot,
        "findings": findings_ctx,
        "policy_clauses": clauses_ctx,
        "missing_documents": gaps_ctx,
        "has_grievance_draft": bool(case.grievance_pack and case.grievance_pack.editable_letter),
    }

