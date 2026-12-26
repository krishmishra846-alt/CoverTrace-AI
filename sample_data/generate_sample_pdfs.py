"""Generate 4 internally consistent fictional PDFs from canonical_case.json.

Run from project root:
    backend\.venv\Scripts\python.exe sample_data\generate_sample_pdfs.py
"""
from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "canonical_case.json"
OUT_DIR = BASE_DIR / "pdfs"

NAVY = colors.HexColor("#142C3D")
TEAL = colors.HexColor("#087F75")
MINT = colors.HexColor("#EAF5F2")
BORDER = colors.HexColor("#DCE5E7")
MUTED = colors.HexColor("#526670")
AMBER_BG = colors.HexColor("#FFF3DF")


def format_inr(val: str | Decimal) -> str:
    d = Decimal(str(val)).quantize(Decimal("0.01"))
    sign = "-" if d < 0 else ""
    d = abs(d)
    whole, frac = f"{d:.2f}".split(".")
    if len(whole) > 3:
        last3 = whole[-3:]
        rest = whole[:-3]
        groups = []
        while len(rest) > 2:
            groups.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.append(rest)
        whole_fmt = ",".join(reversed(groups)) + "," + last3
    else:
        whole_fmt = whole
    return f"{sign}INR {whole_fmt}.{frac}"


def build_styles():
    styles = getSampleStyleSheet()
    return {
        "brand": ParagraphStyle("brand", parent=styles["Heading2"], textColor=TEAL, fontSize=11, spaceAfter=2),
        "title": ParagraphStyle("title", parent=styles["Heading1"], textColor=NAVY, fontSize=18, leading=22, spaceAfter=6),
        "h2": ParagraphStyle("h2", parent=styles["Heading2"], textColor=NAVY, fontSize=12, leading=16, spaceBefore=12, spaceAfter=4),
        "body": ParagraphStyle("body", parent=styles["BodyText"], textColor=NAVY, fontSize=9.5, leading=13.5, spaceAfter=6),
        "small": ParagraphStyle("small", parent=styles["BodyText"], textColor=MUTED, fontSize=8, leading=11, spaceAfter=4),
        "clause": ParagraphStyle(
            "clause",
            parent=styles["BodyText"],
            textColor=NAVY,
            fontSize=9.5,
            leading=14,
            leftIndent=8,
            rightIndent=8,
            spaceBefore=4,
            spaceAfter=6,
            backColor=MINT,
            borderPadding=6,
        ),
    }


def make_header(styles, org: str, doc_title: str, subtitle: str):
    return [
        Paragraph(f"{org}  |  SYNTHETIC DEMONSTRATION DOCUMENT", styles["brand"]),
        Paragraph(doc_title, styles["title"]),
        Paragraph(subtitle, styles["small"]),
        HRFlowable(width="100%", thickness=1.2, color=TEAL, spaceAfter=10),
    ]


def generate_policy_pdf(data: dict, out_path: Path):
    s = build_styles()
    doc = SimpleDocTemplate(str(out_path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm)
    story = make_header(
        s,
        data["insurer_name"],
        "Health Insurance Policy & Schedule",
        f"Policy No.: {data['policy_number']}  |  Plan: {data['policy_plan']}  |  Period: {data['policy_period']}",
    )

    story.append(Paragraph("SECTION 1 — POLICY SCHEDULE & INSURED DETAILS", s["h2"]))
    sched = Table(
        [
            ["Policyholder / Insured Name", data["policyholder_name"]],
            ["Policy Number", data["policy_number"]],
            ["Policy Plan", data["policy_plan"]],
            ["Policy Period", data["policy_period"]],
            ["Annual Sum Insured", format_inr(data["sum_insured"])],
            ["Insurer", data["insurer_name"]],
            ["Co-payment Applicable", f"{data['co_payment_percent']}% on admissible claim amount"],
            ["Room Rent Eligibility", f"Single Private AC Room up to {format_inr(data['policy_room_limit_per_day'])} per day"],
        ],
        colWidths=[65 * mm, 105 * mm],
    )
    sched.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), MINT),
        ("TEXTCOLOR", (0, 0), (-1, -1), NAVY),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(sched)
    story.append(Spacer(1, 8))
    story.append(Paragraph(
        "Notice: This is a fictional policy schedule created for the CoverTrace AI hackathon demonstration. "
        "Endorsements or add-on riders, if separately issued, modify base policy terms.",
        s["small"],
    ))

    story.append(PageBreak())
    story.append(Paragraph("SECTION 2 — COVERAGE TERMS, LIMITS & DEDUCTIONS", s["h2"]))

    clauses = [
        (
            "Clause 3.1 — Sum Insured & Room Rent Eligibility",
            f"The Annual Sum Insured under this policy is {format_inr(data['sum_insured'])}. "
            f"Room rent is eligible up to Single Private AC Room (maximum {format_inr(data['policy_room_limit_per_day'])} per day). "
            "Twin-Sharing Room charges are fully eligible when the billed daily tariff does not exceed the stated cap. "
            "Proportionate deductions apply only if the insured occupies a room category exceeding the eligible limit or daily tariff cap."
        ),
        (
            "Clause 4.2 — Co-payment Condition",
            f"A mandatory co-payment of {data['co_payment_percent']}% applies to the admissible claim amount "
            "for all inpatient hospitalisation claims submitted under Policy Plan Silver Care. "
            "The co-payment base excludes non-payable administrative items and any policy-supported disallowances."
        ),
        (
            "Clause 5.4 — Non-Payable Administrative & Personal Items",
            "Admission charges, administrative registration fees, documentation fees, and personal comfort items "
            "listed in Annexure II are excluded from reimbursement. Necessary clinical consumables used directly in active inpatient treatment "
            "are payable unless specifically excluded in Annexure II."
        ),
        (
            "Clause 6.1 — Initial Waiting Period",
            "A 30-day initial waiting period applies from the policy inception date (01 Apr 2026), except for claims arising from accidental injuries. "
            "Acute inpatient hospitalisation claims occurring after the initial 30-day period are eligible subject to policy terms and exclusions."
        ),
        (
            "Clause 8.3 — Claim Settlement & Itemised Deduction Statement",
            "Every partial disallowance or deduction communicated by the insurer shall specify the exact amount deducted, "
            "the corresponding hospital invoice line item, and the specific policy clause relied upon."
        ),
    ]
    for title, text in clauses:
        story.append(Paragraph(title, s["h2"]))
        story.append(Paragraph(text, s["clause"]))

    story.append(Spacer(1, 10))
    story.append(Paragraph(
        "Endorsement Note: Annexure II (List of Non-Medical Consumables) is maintained separately and is NOT attached in this base schedule PDF.",
        s["small"],
    ))

    doc.build(story)


def generate_invoice_pdf(data: dict, out_path: Path):
    s = build_styles()
    doc = SimpleDocTemplate(str(out_path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm)
    story = make_header(
        s,
        data["hospital_name"],
        "Final Inpatient Hospital Invoice",
        f"Invoice No.: CCH-INV-2026-9081  |  Patient: {data['patient_name']}  |  Claim Ref: {data['claim_id']}",
    )

    meta = Table(
        [
            ["Patient Name", data["patient_name"], "Admission Date", data["admission_date"]],
            ["Hospital", data["hospital_name"], "Discharge Date", data["discharge_date"]],
            ["Room Category", data["room_category_billed"], "Length of Stay", f"{data['stay_days']} days"],
            ["Daily Room Tariff", format_inr(data["room_rate_per_day"]), "Policy No.", data["policy_number"]],
        ],
        colWidths=[34 * mm, 61 * mm, 32 * mm, 43 * mm],
    )
    meta.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), MINT),
        ("BACKGROUND", (2, 0), (2, -1), MINT),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(meta)
    story.append(Spacer(1, 10))
    story.append(Paragraph("ITEMISED BILL SUMMARY", s["h2"]))

    rows = [["Line", "Date", "Category", "Description", "Amount"]]
    for item in data["line_items"]:
        rows.append([
            item["line_id"],
            item["date"],
            item["category"],
            item["description"],
            format_inr(item["amount"]),
        ])
    rows.append(["", "", "", "TOTAL BILLED AMOUNT", format_inr(data["billed_amount"])])

    tbl = Table(rows, colWidths=[14 * mm, 34 * mm, 26 * mm, 68 * mm, 28 * mm], repeatRows=1)
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.2),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("ALIGN", (4, 1), (4, -1), "RIGHT"),
        ("BACKGROUND", (0, -1), (-1, -1), MINT),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("TOPPADDING", (0, 0), (-1, -1), 4.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 10))
    story.append(Paragraph(
        "Billing Desk Note: Repeat blood panels on 2026-11-14 (Lines L09 and L10) represent laboratory entries billed on the same date. "
        "Please verify clinical timestamps against lab requisitions if clarification is required.",
        s["small"],
    ))
    story.append(Paragraph("This is a synthetic invoice for demonstration purposes only.", s["small"]))

    doc.build(story)


def generate_discharge_pdf(data: dict, out_path: Path):
    s = build_styles()
    doc = SimpleDocTemplate(str(out_path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm)
    story = make_header(
        s,
        data["hospital_name"],
        "Inpatient Discharge Summary",
        f"Patient: {data['patient_name']}  |  Admission: {data['admission_date']}  |  Discharge: {data['discharge_date']}",
    )

    info = Table(
        [
            ["Patient Name", data["patient_name"]],
            ["Policy Number", data["policy_number"]],
            ["Claim Reference", data["claim_id"]],
            ["Date of Admission", data["admission_date"]],
            ["Date of Discharge", data["discharge_date"]],
            ["Ward / Room Allotted", f"{data['room_category_billed']} (Billed @ {format_inr(data['room_rate_per_day'])}/day)"],
            ["Primary Diagnosis", data["diagnosis"]],
        ],
        colWidths=[55 * mm, 115 * mm],
    )
    info.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), MINT),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(info)
    story.append(Spacer(1, 8))

    story.append(Paragraph("CLINICAL COURSE IN HOSPITAL", s["h2"]))
    story.append(Paragraph(
        f"The patient was admitted to {data['hospital_name']} on {data['admission_date']} with fever, productive cough, and reduced oxygen saturation. "
        "Initial stabilization was carried out under High Dependency Monitoring on Day 1, after which the patient was shifted to a "
        f"{data['room_category_billed']} for continued inpatient IV antibiotic therapy, nebulisation, and respiratory physiotherapy. "
        "No room upgrade to a suite or deluxe private category occurred during this hospitalisation.",
        s["body"],
    ))

    story.append(Paragraph("CONDITION AT DISCHARGE & FOLLOW-UP", s["h2"]))
    story.append(Paragraph(
        f"On {data['discharge_date']}, the patient was afebrile, hemodynamically stable, and maintaining normal oxygen saturation on room air. "
        "Discharged with oral step-down antibiotics and advised outpatient pulmonology follow-up after 7 days.",
        s["body"],
    ))
    story.append(Paragraph("This is a synthetic discharge summary prepared for demonstration purposes only.", s["small"]))
    doc.build(story)


def generate_settlement_pdf(data: dict, out_path: Path):
    s = build_styles()
    doc = SimpleDocTemplate(str(out_path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm)
    story = make_header(
        s,
        data["insurer_name"],
        "Claim Settlement & Deduction Statement",
        f"Claim ID: {data['claim_id']}  |  Policy No.: {data['policy_number']}  |  Settlement Date: {data['settlement_date']}",
    )

    story.append(Paragraph("CLAIM FINANCIAL SUMMARY", s["h2"]))
    summary = Table(
        [
            ["Policyholder / Patient", data["patient_name"]],
            ["Hospital", data["hospital_name"]],
            ["Claim Identifier", data["claim_id"]],
            ["Policy Period", data["policy_period"]],
            ["Amount Claimed / Billed", format_inr(data["billed_amount"])],
            ["Total Deductions Applied", format_inr(data["deducted_amount"])],
            ["Total Amount Approved", format_inr(data["approved_amount"])],
            ["Settlement Date", data["settlement_date"]],
        ],
        colWidths=[65 * mm, 105 * mm],
    )
    summary.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), MINT),
        ("BACKGROUND", (0, 6), (-1, 6), AMBER_BG),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (0, 6), (-1, 6), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(summary)
    story.append(Spacer(1, 10))

    story.append(Paragraph("ITEMISED DEDUCTION REASONS", s["h2"]))
    rows = [["ID", "Deduction Description", "Policy Ref", "Stated Reason", "Amount"]]
    for d in data["deductions"]:
        rows.append([
            d["deduction_id"],
            d["label"],
            d["policy_clause"] or "Not cited",
            d["insurer_reason"],
            format_inr(d["amount"]),
        ])
    rows.append(["", "TOTAL DEDUCTIONS", "", "", format_inr(data["deducted_amount"])])

    tbl = Table(rows, colWidths=[12 * mm, 36 * mm, 20 * mm, 74 * mm, 28 * mm])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.2),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("ALIGN", (4, 1), (4, -1), "RIGHT"),
        ("BACKGROUND", (0, -1), (-1, -1), MINT),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 10))
    story.append(Paragraph(
        "Grievance Notice: If you seek clarification regarding any deduction in this statement, please write to the "
        "Grievance Redressal Officer of Suraksha Health Assurance Ltd. quoting Claim ID "
        f"{data['claim_id']} and enclosing relevant supporting documents. Unresolved grievances may be escalated to IRDAI Bima Bharosa.",
        s["body"],
    ))
    story.append(Paragraph("This is a fictional settlement letter prepared for demonstration purposes only.", s["small"]))
    doc.build(story)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    generate_policy_pdf(data, OUT_DIR / "Health_Policy_Schedule.pdf")
    generate_invoice_pdf(data, OUT_DIR / "CityCare_Hospital_Invoice.pdf")
    generate_discharge_pdf(data, OUT_DIR / "Discharge_Summary.pdf")
    generate_settlement_pdf(data, OUT_DIR / "Settlement_Letter.pdf")
    print(f"Generated 4 synthetic PDFs in {OUT_DIR}")


if __name__ == "__main__":
    main()
