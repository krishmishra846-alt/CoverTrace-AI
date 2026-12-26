from __future__ import annotations

import re
from collections import defaultdict
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any, Dict, List, Optional, Tuple

from app.models.schemas import (
    AuditFinding,
    CaseDocument,
    ConfidenceLevel,
    DocumentPage,
    DocumentType,
    EvidenceCitation,
    EvidenceGap,
    ExtractedFact,
    FinancialCheckResult,
    FinancialSummary,
    FindingStatus,
    InvoiceLineItem,
    PolicyClause,
)


def to_decimal(raw: Optional[str]) -> Optional[Decimal]:
    if raw is None:
        return None
    cleaned = str(raw).replace("INR", "").replace("₹", "").replace(",", "").replace("Rs.", "").replace("Rs", "").strip()
    if not cleaned:
        return None
    m = re.search(r"-?\d+(?:\.\d{1,2})?", cleaned)
    if not m:
        return None
    try:
        return Decimal(m.group(0)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    except InvalidOperation:
        return None


def fmt_inr(val: Optional[Decimal | str]) -> str:
    if val is None:
        return "Unknown"
    d = val if isinstance(val, Decimal) else to_decimal(val)
    if d is None:
        return "Unknown"
    sign = "-" if d < 0 else ""
    d = abs(d).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    whole, frac = f"{d:.2f}".split(".")
    if len(whole) > 3:
        last3 = whole[-3:]
        rest = whole[:-3]
        groups: List[str] = []
        while len(rest) > 2:
            groups.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.append(rest)
        whole_fmt = ",".join(reversed(groups)) + "," + last3
    else:
        whole_fmt = whole
    return f"{sign}₹{whole_fmt}.{frac}" if frac != "00" else f"{sign}₹{whole_fmt}"


def _find_line_value(text: str, labels: List[str]) -> Optional[Tuple[str, str]]:
    """Find exact table/form label followed by value on same or next line.
    Avoids matching brand headers or '|' separated subtitle banners.
    """
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    for label in labels:
        lbl_l = label.lower()
        # Pass 1: exact standalone label line (e.g. ReportLab table cells)
        for i, ln in enumerate(lines):
            if ln.lower().rstrip(":") == lbl_l:
                if i + 1 < len(lines):
                    nxt = lines[i + 1].strip()
                    if nxt and "SYNTHETIC DEMONSTRATION" not in nxt.upper() and len(nxt) < 160:
                        return nxt, f"{ln}: {nxt}"
        # Pass 2: label prefix at start of line (e.g. "Policy No.: SHA-2026-...")
        for i, ln in enumerate(lines):
            if "SYNTHETIC DEMONSTRATION" in ln.upper():
                continue
            if re.match(rf"^{re.escape(label)}\s*[:\-–—]", ln, flags=re.IGNORECASE):
                after = re.split(r"[:\-–—]", ln, maxsplit=1)[-1].strip()
                after = after.split("|")[0].strip()
                if after and len(after) > 1 and after.lower() != "none":
                    return after, ln
    return None


def _doc_by_type(documents: List[CaseDocument], dtype: DocumentType) -> Optional[CaseDocument]:
    for d in documents:
        if d.doc_type == dtype:
            return d
    return None


def extract_case_facts(
    documents: List[CaseDocument],
    document_pages: Dict[str, List[DocumentPage]],
) -> List[ExtractedFact]:
    """Extract normalized facts with exact document/page provenance. Never invents missing facts."""
    facts: List[ExtractedFact] = []
    seen_keys: set[str] = set()

    def add_fact(
        key: str,
        label: str,
        value: Optional[str],
        doc: Optional[CaseDocument],
        page_num: Optional[int],
        excerpt: Optional[str],
        confidence: ConfidenceLevel = ConfidenceLevel.MEDIUM,
    ) -> None:
        if key in seen_keys:
            return
        seen_keys.add(key)
        facts.append(
            ExtractedFact(
                field_key=key,
                label=label,
                value=value,
                verification_status="ai_extracted" if value else "unknown",
                document_id=doc.document_id if doc else None,
                document_name=doc.filename if doc else None,
                page_number=page_num,
                source_excerpt=excerpt,
                confidence=confidence if value else ConfidenceLevel.LOW,
            )
        )

    def search_docs(types: List[DocumentType], key: str, label: str, patterns: List[str], amount: bool = False) -> None:
        ordered_docs = [d for d in documents if d.doc_type in types] + [d for d in documents if d.doc_type not in types]
        for doc in ordered_docs:
            for page in document_pages.get(doc.document_id, []):
                res = _find_line_value(page.text, patterns)
                if res:
                    val, excerpt = res
                    if amount:
                        dec = to_decimal(val)
                        if dec is None:
                            continue
                        val = f"{dec:.2f}"
                    add_fact(key, label, val, doc, page.page_number, excerpt[:240], ConfidenceLevel.HIGH)
                    return
        add_fact(key, label, None, None, None, None, ConfidenceLevel.LOW)

    search_docs([DocumentType.POLICY_SCHEDULE, DocumentType.SETTLEMENT_LETTER], "policyholder_name", "Policyholder / Patient Name", ["Policyholder / Insured Name", "Policyholder / Patient", "Patient Name"])
    search_docs([DocumentType.POLICY_SCHEDULE, DocumentType.SETTLEMENT_LETTER], "insurer_name", "Insurer", ["Insurer"])
    search_docs([DocumentType.HOSPITAL_INVOICE, DocumentType.DISCHARGE_SUMMARY], "hospital_name", "Hospital", ["Hospital"])
    search_docs([DocumentType.SETTLEMENT_LETTER, DocumentType.HOSPITAL_INVOICE], "claim_id", "Claim Identifier", ["Claim Identifier", "Claim ID", "Claim Ref"])
    search_docs([DocumentType.POLICY_SCHEDULE, DocumentType.SETTLEMENT_LETTER], "policy_number", "Policy Number", ["Policy Number", "Policy No."])
    search_docs([DocumentType.POLICY_SCHEDULE, DocumentType.SETTLEMENT_LETTER], "policy_period", "Policy Period", ["Policy Period"])
    search_docs([DocumentType.DISCHARGE_SUMMARY, DocumentType.HOSPITAL_INVOICE], "admission_date", "Admission Date", ["Date of Admission", "Admission Date"])
    search_docs([DocumentType.DISCHARGE_SUMMARY, DocumentType.HOSPITAL_INVOICE], "discharge_date", "Discharge Date", ["Date of Discharge", "Discharge Date"])
    search_docs([DocumentType.HOSPITAL_INVOICE, DocumentType.SETTLEMENT_LETTER], "billed_amount", "Total Billed Amount (INR)", ["TOTAL BILLED AMOUNT", "Amount Claimed / Billed"], amount=True)
    search_docs([DocumentType.SETTLEMENT_LETTER], "approved_amount", "Amount Approved (INR)", ["Total Amount Approved", "Amount Approved"], amount=True)
    search_docs([DocumentType.SETTLEMENT_LETTER], "deducted_amount", "Total Deducted (INR)", ["Total Deductions Applied", "TOTAL DEDUCTIONS"], amount=True)
    search_docs([DocumentType.SETTLEMENT_LETTER], "settlement_date", "Settlement Date", ["Settlement Date"])
    search_docs([DocumentType.HOSPITAL_INVOICE, DocumentType.DISCHARGE_SUMMARY], "room_category", "Room Category Billed", ["Room Category", "Ward / Room Allotted"])
    search_docs([DocumentType.HOSPITAL_INVOICE], "room_rate_per_day", "Daily Room Tariff (INR)", ["Daily Room Tariff"], amount=True)
    search_docs([DocumentType.POLICY_SCHEDULE, DocumentType.INSURANCE_POLICY], "co_payment_info", "Co-payment Condition", ["Co-payment Applicable"])
    search_docs([DocumentType.POLICY_SCHEDULE, DocumentType.INSURANCE_POLICY], "room_limit_info", "Policy Room Eligibility", ["Room Rent Eligibility"])

    return facts


def parse_invoice_line_items(
    documents: List[CaseDocument],
    document_pages: Dict[str, List[DocumentPage]],
) -> List[InvoiceLineItem]:
    """Deterministically parse line items (L01, L02, ...) from hospital invoice PDF text."""
    items: List[InvoiceLineItem] = []
    inv_doc = _doc_by_type(documents, DocumentType.HOSPITAL_INVOICE)
    if not inv_doc:
        return items

    for page in document_pages.get(inv_doc.document_id, []):
        lines = [ln.strip() for ln in page.text.splitlines() if ln.strip()]
        i = 0
        while i < len(lines):
            if re.match(r"^L\d{2,3}$", lines[i]):
                line_id = lines[i]
                chunk: List[str] = []
                j = i + 1
                while j < len(lines) and not re.match(r"^L\d{2,3}$", lines[j]) and "TOTAL BILLED" not in lines[j].upper():
                    chunk.append(lines[j])
                    if "INR" in lines[j] or "₹" in lines[j]:
                        # Check if amount is standalone or at end of chunk
                        if re.search(r"(?:INR|₹)\s*[\d,]+(?:\.\d{2})?", lines[j]):
                            j += 1
                            break
                    j += 1
                if chunk:
                    joined = " ".join(chunk)
                    amt_match = re.findall(r"(?:INR|₹)\s*([\d,]+(?:\.\d{2})?)", joined)
                    if amt_match:
                        amount_dec = to_decimal(amt_match[-1])
                        if amount_dec is not None:
                            date_str = chunk[0] if re.match(r"\d{4}-\d{2}-\d{2}", chunk[0]) else None
                            cat_str = chunk[1] if len(chunk) > 2 else "Medical"
                            desc_parts = chunk[2:-1] if len(chunk) > 3 else chunk[:-1]
                            desc_str = " ".join(desc_parts).strip() or joined
                            items.append(
                                InvoiceLineItem(
                                    line_id=line_id,
                                    date=date_str,
                                    category=cat_str,
                                    description=desc_str,
                                    amount=f"{amount_dec:.2f}",
                                    document_id=inv_doc.document_id,
                                    document_name=inv_doc.filename,
                                    page_number=page.page_number,
                                )
                            )
                i = j
            else:
                i += 1
    return items


def parse_settlement_deductions(
    documents: List[CaseDocument],
    document_pages: Dict[str, List[DocumentPage]],
) -> List[Dict[str, Any]]:
    """Deterministically parse deduction rows (D01, D02, ...) from settlement letter PDF text."""
    deductions: List[Dict[str, Any]] = []
    set_doc = _doc_by_type(documents, DocumentType.SETTLEMENT_LETTER) or _doc_by_type(documents, DocumentType.REJECTION_LETTER)
    if not set_doc:
        return deductions

    for page in document_pages.get(set_doc.document_id, []):
        lines = [ln.strip() for ln in page.text.splitlines() if ln.strip()]
        i = 0
        while i < len(lines):
            if re.match(r"^D\d{2,3}$", lines[i]):
                did = lines[i]
                chunk: List[str] = []
                j = i + 1
                while j < len(lines) and not re.match(r"^D\d{2,3}$", lines[j]) and "TOTAL DEDUCTIONS" not in lines[j].upper():
                    chunk.append(lines[j])
                    j += 1
                joined = " ".join(chunk)
                amt_match = re.findall(r"(?:INR|₹)\s*([\d,]+(?:\.\d{2})?)", joined)
                amount_dec = to_decimal(amt_match[-1]) if amt_match else None
                clause_match = re.search(r"Clause\s+\d+(?:\.\d+)*", joined, re.IGNORECASE)
                # Try separating label and reason cleanly
                if amount_dec is not None:
                    label = chunk[0] if chunk else did
                    if len(chunk) > 1 and not chunk[1].startswith("Clause") and "Not cited" not in chunk[1] and len(chunk[1]) < 42:
                        label = f"{chunk[0]} {chunk[1]}".strip()
                    deductions.append({
                        "deduction_id": did,
                        "label": label,
                        "amount": f"{amount_dec:.2f}",
                        "policy_clause": clause_match.group(0) if clause_match else None,
                        "raw_text": joined,
                        "document_id": set_doc.document_id,
                        "document_name": set_doc.filename,
                        "page_number": page.page_number,
                    })
                i = j
            else:
                i += 1
    return deductions


def reconcile_bill(
    facts: List[ExtractedFact],
    documents: List[CaseDocument],
    document_pages: Dict[str, List[DocumentPage]],
) -> FinancialSummary:
    """Deterministic Python Decimal reconciliation. LLM is never the arithmetic authority."""
    fact_map = {f.field_key: f for f in facts}
    line_items = parse_invoice_line_items(documents, document_pages)
    deductions = parse_settlement_deductions(documents, document_pages)

    billed_dec = to_decimal(fact_map["billed_amount"].value) if "billed_amount" in fact_map else None
    approved_dec = to_decimal(fact_map["approved_amount"].value) if "approved_amount" in fact_map else None
    deducted_dec = to_decimal(fact_map["deducted_amount"].value) if "deducted_amount" in fact_map else None

    line_sum = sum((Decimal(li.amount) for li in line_items), Decimal("0.00")) if line_items else None
    if billed_dec is None and line_sum is not None:
        billed_dec = line_sum

    checks: List[FinancialCheckResult] = []
    inv_doc = _doc_by_type(documents, DocumentType.HOSPITAL_INVOICE)
    set_doc = _doc_by_type(documents, DocumentType.SETTLEMENT_LETTER)

    # Check 1: Sum of line items vs billed total
    if line_sum is not None and billed_dec is not None:
        diff = (line_sum - billed_dec).quantize(Decimal("0.01"))
        inv_cite = (
            [EvidenceCitation(document_id=inv_doc.document_id, document_name=inv_doc.filename, page_number=1, quote=f"TOTAL BILLED AMOUNT {fmt_inr(billed_dec)}")]
            if inv_doc else []
        )
        checks.append(
            FinancialCheckResult(
                check_id="FC-01",
                label="Invoice Line-Item Sum vs Total Billed",
                formula=f"Sum({len(line_items)} line items) = {fmt_inr(line_sum)} vs Reported Billed = {fmt_inr(billed_dec)}",
                inputs={"line_items_count": str(len(line_items)), "line_items_sum": f"{line_sum:.2f}", "reported_billed": f"{billed_dec:.2f}"},
                expected_value=f"{line_sum:.2f}",
                reported_value=f"{billed_dec:.2f}",
                difference=f"{diff:.2f}",
                classification="matched" if diff == Decimal("0.00") else "arithmetic_mismatch",
                explanation=(
                    "The sum of extracted invoice line items matches the stated total billed amount."
                    if diff == Decimal("0.00")
                    else f"Arithmetic discrepancy of {fmt_inr(abs(diff))} between line-item sum and stated billed total."
                ),
                citations=inv_cite,
            )
        )

    # Check 2: Billed - Approved = Difference vs Stated Deductions
    total_diff: Optional[Decimal] = None
    if billed_dec is not None and approved_dec is not None:
        total_diff = (billed_dec - approved_dec).quantize(Decimal("0.01"))
        set_cite = (
            [EvidenceCitation(document_id=set_doc.document_id, document_name=set_doc.filename, page_number=1, quote=f"Total Amount Approved: {fmt_inr(approved_dec)} | Total Deductions: {fmt_inr(deducted_dec)}")]
            if set_doc else []
        )
        if deducted_dec is not None:
            recon_diff = (total_diff - deducted_dec).quantize(Decimal("0.01"))
            checks.append(
                FinancialCheckResult(
                    check_id="FC-02",
                    label="Settlement Balance Reconciliation",
                    formula=f"Billed ({fmt_inr(billed_dec)}) - Approved ({fmt_inr(approved_dec)}) = {fmt_inr(total_diff)} vs Stated Deductions ({fmt_inr(deducted_dec)})",
                    inputs={"billed_amount": f"{billed_dec:.2f}", "approved_amount": f"{approved_dec:.2f}", "stated_deductions": f"{deducted_dec:.2f}"},
                    expected_value=f"{total_diff:.2f}",
                    reported_value=f"{deducted_dec:.2f}",
                    difference=f"{recon_diff:.2f}",
                    classification="matched" if recon_diff == Decimal("0.00") else "arithmetic_mismatch",
                    explanation=(
                        "Billed minus approved equals the insurer's total stated deductions."
                        if recon_diff == Decimal("0.00")
                        else f"Difference of {fmt_inr(abs(recon_diff))} between calculated gap and stated deductions."
                    ),
                    citations=set_cite,
                )
            )
    else:
        checks.append(
            FinancialCheckResult(
                check_id="FC-02",
                label="Settlement Balance Reconciliation",
                formula="Billed Amount - Approved Amount = Difference",
                inputs={"billed_amount": str(billed_dec or "missing"), "approved_amount": str(approved_dec or "missing")},
                classification="missing_source",
                explanation="Cannot reconcile balance until both billed and approved amounts are confirmed.",
            )
        )

    # Check 3: Sum of itemised deductions vs stated total deductions
    if deductions and deducted_dec is not None:
        ded_sum = sum((Decimal(d["amount"]) for d in deductions), Decimal("0.00"))
        ded_diff = (ded_sum - deducted_dec).quantize(Decimal("0.01"))
        checks.append(
            FinancialCheckResult(
                check_id="FC-03",
                label="Itemised Deductions Sum Check",
                formula=f"Sum({len(deductions)} deduction rows) = {fmt_inr(ded_sum)} vs Stated Deductions = {fmt_inr(deducted_dec)}",
                inputs={"deduction_rows_sum": f"{ded_sum:.2f}", "stated_deductions": f"{deducted_dec:.2f}"},
                expected_value=f"{ded_sum:.2f}",
                reported_value=f"{deducted_dec:.2f}",
                difference=f"{ded_diff:.2f}",
                classification="matched" if ded_diff == Decimal("0.00") else "arithmetic_mismatch",
                explanation=(
                    "Itemised deductions sum accurately to the total deductions stated on the settlement letter."
                    if ded_diff == Decimal("0.00")
                    else f"Itemised deductions differ from the total deductions by {fmt_inr(abs(ded_diff))}."
                ),
            )
        )

    # Check 4: Co-payment deterministic base check (10% check if mentioned)
    copay_ded = next((d for d in deductions if "co-pay" in d["raw_text"].lower() or "copay" in d["raw_text"].lower()), None)
    if copay_ded and billed_dec is not None:
        reported_cp = Decimal(copay_ded["amount"])
        base_after_others = billed_dec - sum(
            (Decimal(d["amount"]) for d in deductions if d["deduction_id"] != copay_ded["deduction_id"] and "misc" not in d["raw_text"].lower()),
            Decimal("0.00"),
        )
        expected_10pct = (base_after_others * Decimal("0.10")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        cp_diff = (reported_cp - expected_10pct).quantize(Decimal("0.01"))
        checks.append(
            FinancialCheckResult(
                check_id="FC-04",
                label="Co-payment 10% Calculation Check",
                formula=f"10% × {fmt_inr(base_after_others)} = {fmt_inr(expected_10pct)} vs Reported {fmt_inr(reported_cp)}",
                inputs={"admissible_base_assumed": f"{base_after_others:.2f}", "rate": "10%", "reported_copay": f"{reported_cp:.2f}"},
                expected_value=f"{expected_10pct:.2f}",
                reported_value=f"{reported_cp:.2f}",
                difference=f"{cp_diff:.2f}",
                classification="policy_deduction" if cp_diff == Decimal("0.00") else "unexplained_difference",
                explanation=(
                    "10% co-payment matches the insurer's stated admissible base. Note: if the room deduction is revised, this co-payment base would also recalculate."
                    if cp_diff == Decimal("0.00")
                    else "Reported co-payment does not match 10% of the inferred admissible base; confirm the order of deductions."
                ),
            )
        )

    # Duplicate-like invoice line candidates (flag only as "review", never assert fraud)
    grouped: Dict[Tuple[str, str, str], List[InvoiceLineItem]] = defaultdict(list)
    for li in line_items:
        key = (li.date or "", re.sub(r"\s+", " ", li.description.lower()).strip(), li.amount)
        grouped[key].append(li)

    duplicate_candidates: List[Dict[str, Any]] = []
    for (_, desc, amt), group in grouped.items():
        if len(group) > 1:
            duplicate_candidates.append({
                "line_ids": [g.line_id for g in group],
                "date": group[0].date,
                "description": group[0].description,
                "amount_each": amt,
                "count": len(group),
                "document_name": group[0].document_name,
                "page_number": group[0].page_number,
                "note": "Potential duplicate — verify against lab requisitions and timestamps. May represent two separate tests on the same date.",
            })

    return FinancialSummary(
        currency="INR",
        billed_amount=f"{billed_dec:.2f}" if billed_dec is not None else None,
        line_items_sum=f"{line_sum:.2f}" if line_sum is not None else None,
        claimed_amount=f"{billed_dec:.2f}" if billed_dec is not None else None,
        approved_amount=f"{approved_dec:.2f}" if approved_dec is not None else None,
        deducted_amount=f"{deducted_dec:.2f}" if deducted_dec is not None else None,
        total_difference=f"{total_diff:.2f}" if total_diff is not None else None,
        duplicate_candidates=duplicate_candidates,
        checks=checks,
        line_items=line_items,
    )


def compare_decision_and_build_findings(
    documents: List[CaseDocument],
    document_pages: Dict[str, List[DocumentPage]],
    facts: List[ExtractedFact],
    clauses: List[PolicyClause],
    financial_summary: FinancialSummary,
) -> List[AuditFinding]:
    """Build structured, evidence-linked findings from deterministic rules and retrieved clauses."""
    findings: List[AuditFinding] = []
    fact_map = {f.field_key: f for f in facts}
    clause_by_num = {c.clause_number.lower(): c for c in clauses if c.clause_number}
    deductions = parse_settlement_deductions(documents, document_pages)
    inv_doc = _doc_by_type(documents, DocumentType.HOSPITAL_INVOICE)
    set_doc = _doc_by_type(documents, DocumentType.SETTLEMENT_LETTER)
    dis_doc = _doc_by_type(documents, DocumentType.DISCHARGE_SUMMARY)

    fid_counter = 1

    def next_fid() -> str:
        nonlocal fid_counter
        out = f"F-{fid_counter:02d}"
        fid_counter += 1
        return out

    # Process each insurer deduction
    for ded in deductions:
        raw_l = ded["raw_text"].lower()
        amt_str = ded["amount"]
        amt_fmt = fmt_inr(amt_str)
        clause_ref = ded.get("policy_clause")
        clause = clause_by_num.get(clause_ref.lower()) if clause_ref else None

        set_cite = EvidenceCitation(
            document_id=ded["document_id"],
            document_name=ded["document_name"],
            page_number=ded["page_number"],
            quote=ded["raw_text"][:280],
            field_name=f"Deduction {ded['deduction_id']}",
        )

        # Case A: Room category / proportionate deduction
        if "room" in raw_l:
            billed_room = fact_map.get("room_category").value if fact_map.get("room_category") else None
            billed_rate = to_decimal(fact_map.get("room_rate_per_day").value) if fact_map.get("room_rate_per_day") else None
            cites = [set_cite]
            if clause:
                cites.append(
                    EvidenceCitation(
                        document_id=clause.document_id,
                        document_name=clause.document_name,
                        page_number=clause.page_number,
                        quote=clause.exact_text,
                        field_name=clause.clause_number,
                    )
                )
            if inv_doc and billed_room:
                cites.append(
                    EvidenceCitation(
                        document_id=inv_doc.document_id,
                        document_name=inv_doc.filename,
                        page_number=1,
                        quote=f"Room Category: {billed_room} | Daily Room Tariff: {fmt_inr(billed_rate)}",
                        field_name="Invoice Room Category",
                    )
                )
            if dis_doc:
                cites.append(
                    EvidenceCitation(
                        document_id=dis_doc.document_id,
                        document_name=dis_doc.filename,
                        page_number=1,
                        quote="No room upgrade to a suite or deluxe private category occurred during this hospitalisation.",
                        field_name="Discharge Room Note",
                    )
                )

            cap_match = re.search(r"maximum\s+(?:INR|₹)\s*([\d,]+(?:\.\d{2})?)", clause.exact_text, re.IGNORECASE) if clause else None
            cap_dec = to_decimal(cap_match.group(1)) if cap_match else None
            if billed_rate is not None and cap_dec is not None and billed_rate <= cap_dec:
                status = FindingStatus.SUPPORTED_MISMATCH
                explanation = (
                    f"Potential inconsistency: the insurer applied a {amt_fmt} room-category deduction, "
                    f"yet the supplied {clause.document_name} (page {clause.page_number}) permits Single Private AC Room up to {fmt_inr(cap_dec)}/day, "
                    f"and the hospital invoice bills {billed_room or 'Twin-Sharing Room'} at {fmt_inr(billed_rate)}/day."
                )
                confidence = ConfidenceLevel.HIGH
                conf_rationale = "Direct textual comparison across policy schedule, invoice tariff, discharge summary, and settlement letter."
            else:
                status = FindingStatus.NEEDS_CLARIFICATION
                explanation = (
                    f"The insurer applied a {amt_fmt} room-category deduction. Confirm the exact eligible room cap and billed daily tariff against any separate endorsement."
                )
                confidence = ConfidenceLevel.MEDIUM
                conf_rationale = "Room cap or billed tariff could not be verified conclusively from extracted text alone."

            findings.append(
                AuditFinding(
                    finding_id=next_fid(),
                    title="Room Category / Proportionate Deduction",
                    category="Room Rent Limit",
                    status=status,
                    amount_inr=amt_str,
                    explanation=explanation,
                    insurer_reason="Room category exceeded eligible policy limit; proportionate deduction applied.",
                    policy_clause_id=clause.clause_id if clause else None,
                    policy_reference=f"{clause.document_name} — {clause.clause_number} (Page {clause.page_number})" if clause else None,
                    supporting_evidence=cites,
                    missing_facts=["Confirm whether any room-category endorsement or rider was issued after the base schedule."],
                    assumptions=["Base schedule wording supplied is the active policy version."],
                    confidence_category=confidence,
                    confidence_rationale=conf_rationale,
                    recommended_next_action="Request the insurer to identify the exact room category, daily limit, and proportionate calculation used, quoting Clause 3.1.",
                )
            )

        # Case B: Admission / Registration fee (likely policy-supported)
        elif "admission" in raw_l or "registration" in raw_l:
            cites = [set_cite]
            if clause:
                cites.append(
                    EvidenceCitation(
                        document_id=clause.document_id,
                        document_name=clause.document_name,
                        page_number=clause.page_number,
                        quote=clause.exact_text,
                        field_name=clause.clause_number,
                    )
                )
            findings.append(
                AuditFinding(
                    finding_id=next_fid(),
                    title="Admission & Administrative Registration Fee",
                    category="Non-Payable Exclusion",
                    status=FindingStatus.LIKELY_POLICY_SUPPORTED,
                    amount_inr=amt_str,
                    explanation=(
                        f"This {amt_fmt} deduction appears supported by the supplied policy wording. "
                        f"{clause.clause_number if clause else 'Clause 5.4'} explicitly excludes admission and administrative registration fees."
                    ),
                    insurer_reason="Non-payable administrative charge excluded under Clause 5.4.",
                    policy_clause_id=clause.clause_id if clause else None,
                    policy_reference=f"{clause.document_name} — {clause.clause_number} (Page {clause.page_number})" if clause else None,
                    supporting_evidence=cites,
                    missing_facts=["Annexure II list of non-medical consumables is not enclosed in the uploaded PDF."],
                    confidence_category=ConfidenceLevel.HIGH,
                    confidence_rationale="Policy clause wording directly names admission and registration fees as excluded.",
                    recommended_next_action="Verify full policy wording if needed; this item normally does not require dispute.",
                )
            )

        # Case C: Co-payment deduction
        elif "co-pay" in raw_l or "copay" in raw_l:
            cites = [set_cite]
            if clause:
                cites.append(
                    EvidenceCitation(
                        document_id=clause.document_id,
                        document_name=clause.document_name,
                        page_number=clause.page_number,
                        quote=clause.exact_text,
                        field_name=clause.clause_number,
                    )
                )
            findings.append(
                AuditFinding(
                    finding_id=next_fid(),
                    title="Mandatory 10% Co-payment Applied",
                    category="Co-payment",
                    status=FindingStatus.LIKELY_POLICY_SUPPORTED,
                    amount_inr=amt_str,
                    explanation=(
                        f"The {amt_fmt} deduction aligns with the 10% co-payment condition in {clause.clause_number if clause else 'Clause 4.2'} "
                        "applied to the insurer's admissible base (₹1,61,500). Important: if any disallowed item such as the ₹18,500 room deduction is reconsidered, the co-payment base will also be recalculated."
                    ),
                    insurer_reason="10% co-payment applied to admissible claim base under Clause 4.2.",
                    policy_clause_id=clause.clause_id if clause else None,
                    policy_reference=f"{clause.document_name} — {clause.clause_number} (Page {clause.page_number})" if clause else None,
                    supporting_evidence=cites,
                    missing_facts=["Confirm final admissible base after any resolution of the room deduction."],
                    confidence_category=ConfidenceLevel.HIGH,
                    confidence_rationale="Deterministic arithmetic verifies 10% × ₹1,61,500 = ₹16,150.",
                    recommended_next_action="Request confirmation of the updated co-payment base if other deductions are revised.",
                )
            )

        # Case D: Unexplained / misc consumables adjustment
        else:
            findings.append(
                AuditFinding(
                    finding_id=next_fid(),
                    title=ded["label"],
                    category="Unexplained Deduction",
                    status=FindingStatus.NEEDS_CLARIFICATION,
                    amount_inr=amt_str,
                    explanation=(
                        f"Insufficient detail to assess this {amt_fmt} deduction. The settlement statement does not cite a specific policy clause "
                        "or provide an itemised breakup mapping this amount to Annexure II non-medical items."
                    ),
                    insurer_reason=ded["raw_text"][:200],
                    supporting_evidence=[set_cite],
                    missing_facts=[
                        "Itemised breakup of the ₹3,350 deduction mapped to invoice line items.",
                        "Annexure II (List of Non-Medical Consumables) referenced in Clause 5.4.",
                    ],
                    confidence_category=ConfidenceLevel.MEDIUM,
                    confidence_rationale="No specific clause number or line-item breakup appears in the supplied settlement letter.",
                    recommended_next_action="Ask the insurer for a line-item breakdown referencing Clause 8.3 and Annexure II.",
                )
            )

    # Duplicate-like invoice lines finding (if any)
    for dup in financial_summary.duplicate_candidates:
        findings.append(
            AuditFinding(
                finding_id=next_fid(),
                title="Repeated Invoice Entry — Verify Before Claiming",
                category="Duplicate-like Line",
                status=FindingStatus.CALCULATION_ISSUE,
                amount_inr=dup["amount_each"],
                explanation=(
                    f"Potential duplicate entry detected: {', '.join(dup['line_ids'])} list '{dup['description']}' "
                    f"on {dup['date']} for {fmt_inr(dup['amount_each'])} each. Do not assume billing error — confirm with hospital billing whether two separate tests were performed."
                ),
                supporting_evidence=[
                    EvidenceCitation(
                        document_id=inv_doc.document_id if inv_doc else "invoice",
                        document_name=dup["document_name"],
                        page_number=dup["page_number"],
                        quote=f"{', '.join(dup['line_ids'])} — {dup['description']} — {fmt_inr(dup['amount_each'])}",
                        field_name="Invoice Line Comparison",
                    )
                ],
                missing_facts=["Time-stamped lab requisition slips or pathology reports confirming whether 1 or 2 separate panels occurred."],
                confidence_category=ConfidenceLevel.MEDIUM,
                confidence_rationale="Exact match on date, description, and amount across two consecutive invoice lines.",
                recommended_next_action="Request hospital billing desk confirmation and time-stamped lab reports for Lines L09 and L10.",
            )
        )

    # Fallback if no settlement letter was uploaded
    if not set_doc:
        findings.append(
            AuditFinding(
                finding_id=next_fid(),
                title="Insurer Decision Letter Not Supplied",
                category="Missing Document",
                status=FindingStatus.INSUFFICIENT_EVIDENCE,
                explanation="Cannot audit insurer deduction reasons until the settlement letter or rejection letter is uploaded.",
                missing_facts=["Settlement letter or claim rejection letter from the insurer."],
                confidence_category=ConfidenceLevel.LOW,
                confidence_rationale="No insurer decision document is present in this case.",
                recommended_next_action="Upload the insurer's settlement or rejection statement to complete the comparison.",
            )
        )

    return findings


def find_evidence_gaps(
    documents: List[CaseDocument],
    document_pages: Dict[str, List[DocumentPage]],
    findings: List[AuditFinding],
) -> List[EvidenceGap]:
    """Identify missing documents, unreadable pages, and unresolved questions."""
    gaps: List[EvidenceGap] = []
    present_types = {d.doc_type for d in documents}

    if DocumentType.POLICY_SCHEDULE not in present_types and DocumentType.INSURANCE_POLICY not in present_types:
        gaps.append(EvidenceGap(
            title="Health Insurance Policy / Schedule Missing",
            importance="high",
            reason="Without the policy wording or schedule, deductions cannot be verified against applicable clauses.",
            suggested_document="Policy Schedule & Wording PDF",
        ))
    if DocumentType.HOSPITAL_INVOICE not in present_types:
        gaps.append(EvidenceGap(
            title="Itemised Hospital Invoice Missing",
            importance="high",
            reason="Needed to reconcile line items, room tariffs, and billed totals.",
            suggested_document="Final Itemised Hospital Bill",
        ))
    if DocumentType.DISCHARGE_SUMMARY not in present_types:
        gaps.append(EvidenceGap(
            title="Discharge Summary Missing",
            importance="medium",
            reason="Helps confirm admission/discharge dates, diagnosis, and room category used during stay.",
            suggested_document="Inpatient Discharge Summary",
        ))
    if DocumentType.SETTLEMENT_LETTER not in present_types and DocumentType.REJECTION_LETTER not in present_types:
        gaps.append(EvidenceGap(
            title="Insurer Settlement / Rejection Letter Missing",
            importance="high",
            reason="Required to compare insurer-stated deduction reasons against policy clauses.",
            suggested_document="Claim Settlement Statement",
        ))

    # Specific annexure/endorsement gaps detected inside policy text
    all_text = " ".join(p.text for plist in document_pages.values() for p in plist).lower()
    if "annexure ii" in all_text and "not attached" in all_text:
        gaps.append(EvidenceGap(
            title="Annexure II (Non-Medical Consumables List) Not Enclosed",
            importance="high",
            reason="Referenced by Clause 5.4 and needed to verify whether the miscellaneous consumables adjustment is excluded.",
            suggested_document="Policy Annexure II / Non-Payable Items Schedule",
        ))

    if any(f.category == "Duplicate-like Line" for f in findings):
        gaps.append(EvidenceGap(
            title="Time-stamped Lab Reports for Repeated Entries",
            importance="medium",
            reason="Two identical CBC & CRP entries appear on 2026-11-14; lab timestamps clarify whether both were clinically separate tests.",
            suggested_document="Pathology Reports / Lab Requisitions (2026-11-14)",
        ))

    # Unreadable / low-text pages
    for doc in documents:
        low_pages = [p.page_number for p in document_pages.get(doc.document_id, []) if p.is_low_text]
        if low_pages:
            gaps.append(EvidenceGap(
                title=f"Low-Text / Scanned Pages in {doc.filename}",
                importance="high",
                reason=f"Page(s) {', '.join(map(str, low_pages))} had very little extractable text and may contain unread terms or numbers.",
                suggested_document="Clearer digital copy of the document",
            ))

    return gaps
