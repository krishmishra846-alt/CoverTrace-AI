from __future__ import annotations

import io
from typing import Any, Dict, List

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.schemas import CaseRecord, GrievancePack
from app.services.audit_rules import fmt_inr


OFFICIAL_ESCALATION_ROUTES: List[Dict[str, str]] = [
    {
        "step": "1",
        "title": "Insurer Grievance Redressal Officer (GRO)",
        "description": "Submit a written clarification/grievance request with supporting documents and obtain written acknowledgement.",
        "url": "https://irdai.gov.in/",
        "note": "Check your insurer's policy wording or settlement letter for the designated GRO email and reference number.",
    },
    {
        "step": "2",
        "title": "IRDAI Bima Bharosa Portal",
        "description": "If unresolved or dissatisfied with the insurer's response, escalate online via IRDAI's grievance portal.",
        "url": "https://bimabharosa.irdai.gov.in/",
        "note": "Verify current escalation timelines directly on the official portal (timelines may be updated periodically).",
    },
    {
        "step": "3",
        "title": "Council for Insurance Ombudsmen",
        "description": "Independent dispute resolution forum for eligible personal health insurance complaints.",
        "url": "https://www.cioins.co.in/",
        "note": "Keep copies of the policy, hospital bill, discharge summary, settlement letter, and GRO acknowledgement.",
    },
]


def build_grievance_pack(case: CaseRecord) -> GrievancePack:
    fact_map = {f.field_key: f.value for f in case.extracted_facts if f.value}
    fin = case.financial_summary

    claim_id = case.claim_reference or fact_map.get("claim_id") or case.case_id
    policy_no = fact_map.get("policy_number") or "Not specified"
    insurer = case.insurer_name or fact_map.get("insurer_name") or "Insurer"
    hospital = case.hospital_name or fact_map.get("hospital_name") or "Hospital"
    patient = fact_map.get("policyholder_name") or case.policyholder_alias or "Policyholder"

    billed = fmt_inr(fin.billed_amount) if fin else "Unknown"
    approved = fmt_inr(fin.approved_amount) if fin else "Unknown"
    diff = fmt_inr(fin.total_difference or fin.deducted_amount) if fin else "Unknown"

    issue_table: List[Dict[str, Any]] = []
    evidence_index: List[Dict[str, Any]] = []
    questions: List[str] = []

    for f in case.findings:
        issue_table.append({
            "finding_id": f.finding_id,
            "title": f.title,
            "status": f.status.value,
            "amount": fmt_inr(f.amount_inr) if f.amount_inr else "—",
            "policy_reference": f.policy_reference or "Not cited",
            "recommended_action": f.recommended_next_action,
        })
        if f.status.value in ("supported_mismatch", "needs_clarification", "calculation_issue"):
            questions.append(f"[{f.finding_id}] {f.recommended_next_action}")
        for ev in f.supporting_evidence:
            evidence_index.append({
                "finding_id": f.finding_id,
                "document_name": ev.document_name,
                "page_number": ev.page_number,
                "quote": ev.quote,
            })

    missing_checklist = [
        f"{g.title} — {g.reason}"
        for g in case.evidence_gaps
    ]

    exec_summary = (
        f"This audit reviews health insurance Claim {claim_id} ({policy_no}) for treatment at {hospital}. "
        f"Total billed: {billed}; insurer approved: {approved}; difference to explain: {diff}. "
        f"CoverTrace identified {len(case.findings)} structured finding(s) and {len(case.evidence_gaps)} evidence gap(s). "
        "This pack prepares cautious, evidence-linked clarification requests for human review; it does not assert a legal entitlement or guarantee recovery."
    )

    letter_lines = [
        f"To: Grievance Redressal Officer, {insurer}",
        f"Subject: Request for Itemised Clarification — Claim ID {claim_id} | Policy No. {policy_no}",
        "",
        "Dear Sir / Madam,",
        "",
        f"I am writing on behalf of policyholder {patient} regarding the partial settlement issued for Claim ID {claim_id} "
        f"under Policy No. {policy_no} concerning inpatient treatment at {hospital}.",
        "",
        "1. Financial Summary from Supplied Documents",
        f"   - Total Billed Amount: {billed}",
        f"   - Total Approved Amount: {approved}",
        f"   - Total Deductions / Difference: {diff}",
        "",
        "2. Issue-wise Observations & Evidence References",
    ]
    for f in case.findings:
        amt = f" ({fmt_inr(f.amount_inr)})" if f.amount_inr else ""
        letter_lines.append(f"   - [{f.finding_id}] {f.title}{amt} — {f.status.value.replace('_', ' ').title()}")
        letter_lines.append(f"     {f.explanation}")
        if f.policy_reference:
            letter_lines.append(f"     Source: {f.policy_reference}")

    letter_lines.extend([
        "",
        "3. Clarification Requested",
    ])
    for idx, q in enumerate(questions or ["Please share the itemised deduction calculation sheet referencing applicable policy clauses."], start=1):
        letter_lines.append(f"   {idx}. {q}")

    letter_lines.extend([
        "",
        "4. Enclosed / Referenced Evidence Index",
    ])
    for d in case.documents:
        letter_lines.append(f"   - {d.filename} ({d.page_count} page(s))")

    letter_lines.extend([
        "",
        "I request a written acknowledgement and clause-referenced response so that I may understand how each deduction was calculated. "
        "Please note that this letter seeks clarification and does not substitute for formal review by the insurer or regulator.",
        "",
        "Sincerely,",
        patient,
    ])

    return GrievancePack(
        executive_summary=exec_summary,
        claim_overview={
            "claim_id": claim_id,
            "policy_number": policy_no,
            "insurer_name": insurer,
            "hospital_name": hospital,
            "patient_name": patient,
            "billed_amount": billed,
            "approved_amount": approved,
            "difference": diff,
        },
        issue_table=issue_table,
        missing_document_checklist=missing_checklist,
        clarification_questions=questions,
        editable_letter="\n".join(letter_lines),
        evidence_index=evidence_index,
        official_escalation_routes=OFFICIAL_ESCALATION_ROUTES,
    )


def export_grievance_pack_pdf(case: CaseRecord) -> bytes:
    """Render the Grievance Pack to a clean downloadable PDF using ReportLab."""
    pack = case.grievance_pack or build_grievance_pack(case)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )
    navy = colors.HexColor("#142C3D")
    teal = colors.HexColor("#087F75")
    mint = colors.HexColor("#EAF5F2")
    border = colors.HexColor("#DCE5E7")

    styles = getSampleStyleSheet()
    st_brand = ParagraphStyle("brand", parent=styles["Heading3"], textColor=teal, fontSize=10, spaceAfter=2)
    st_title = ParagraphStyle("title", parent=styles["Heading1"], textColor=navy, fontSize=17, spaceAfter=6)
    st_h2 = ParagraphStyle("h2", parent=styles["Heading2"], textColor=navy, fontSize=11.5, spaceBefore=10, spaceAfter=4)
    st_body = ParagraphStyle("body", parent=styles["BodyText"], textColor=navy, fontSize=9, leading=13, spaceAfter=5)
    st_small = ParagraphStyle("small", parent=styles["BodyText"], textColor=colors.HexColor("#526670"), fontSize=8, leading=11)

    story = [
        Paragraph("COVERTRACE AI  |  EVIDENCE-BACKED GRIEVANCE & CLARIFICATION PACK", st_brand),
        Paragraph(f"Case {case.case_id}: {case.title}", st_title),
        HRFlowable(width="100%", thickness=1.2, color=teal, spaceAfter=8),
        Paragraph("Executive Summary", st_h2),
        Paragraph(pack.executive_summary, st_body),
    ]

    if pack.issue_table:
        story.append(Paragraph("Issue-wise Audit Findings", st_h2))
        rows = [["ID", "Finding", "Status", "Amount", "Policy Ref"]]
        for row in pack.issue_table:
            rows.append([
                row["finding_id"],
                Paragraph(row["title"], st_small),
                row["status"].replace("_", " ").title(),
                row["amount"],
                Paragraph(row["policy_reference"], st_small),
            ])
        tbl = Table(rows, colWidths=[14 * mm, 52 * mm, 34 * mm, 24 * mm, 54 * mm])
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), navy),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.5, border),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(tbl)

    if pack.missing_document_checklist:
        story.append(Paragraph("Missing Documents & Verification Checklist", st_h2))
        for item in pack.missing_document_checklist:
            story.append(Paragraph(f"• {item}", st_body))

    story.append(Paragraph("Editable Grievance / Clarification Draft", st_h2))
    for para in pack.editable_letter.splitlines():
        if para.strip():
            story.append(Paragraph(para.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"), st_body))
        else:
            story.append(Spacer(1, 3))

    story.append(Spacer(1, 8))
    story.append(Paragraph(
        "Disclaimer: CoverTrace AI provides document analysis and grievance preparation assistance. "
        "It does not determine legal entitlement, guarantee claim recovery, or replace qualified professional advice.",
        st_small,
    ))
    doc.build(story)
    return buf.getvalue()
