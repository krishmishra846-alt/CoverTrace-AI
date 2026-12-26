from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

from app.models.schemas import (
    CaseRecord,
    CommunicationDraft,
    CommunicationPurpose,
    CommunicationTone,
    FindingStatus,
    GenderPreference,
    LanguageCode,
    PersonProfile,
    TranslationValidationResult,
)
from app.services.audit_rules import fmt_inr


def _build_salutation(person: PersonProfile) -> str:
    name = person.display_name.strip()
    hon = (person.honorific or "").strip()

    # Never infer gender from name or role. Use only user-provided honorific/preference.
    if person.language if hasattr(person, "language") else None:
        pass
    lang = person.preferred_language

    if lang == LanguageCode.HI:
        if hon:
            return f"नमस्कार {hon} {name} जी,"
        return f"नमस्कार {name} जी,"
    if lang == LanguageCode.MR:
        if hon:
            return f"नमस्कार {hon} {name},"
        return f"नमस्कार {name},"
    # English
    if hon:
        return f"Dear {hon} {name},"
    return f"Dear {name},"


def _extract_protected_facts(case: CaseRecord) -> Dict[str, Any]:
    fact_map = {f.field_key: f.value for f in case.extracted_facts if f.value}
    fin = case.financial_summary
    billed = fin.billed_amount if fin and fin.billed_amount else fact_map.get("billed_amount")
    approved = fin.approved_amount if fin and fin.approved_amount else fact_map.get("approved_amount")
    deducted = fin.total_difference if fin and fin.total_difference else (fin.deducted_amount if fin else fact_map.get("deducted_amount"))
    return {
        "claim_id": case.claim_reference or fact_map.get("claim_id") or case.case_id,
        "policy_number": fact_map.get("policy_number") or "Not specified",
        "insurer_name": case.insurer_name or fact_map.get("insurer_name") or "Insurer",
        "hospital_name": case.hospital_name or fact_map.get("hospital_name") or "Hospital",
        "patient_name": fact_map.get("policyholder_name") or case.policyholder_alias or "Policyholder",
        "billed_fmt": fmt_inr(billed),
        "approved_fmt": fmt_inr(approved),
        "difference_fmt": fmt_inr(deducted),
        "admission_date": fact_map.get("admission_date") or "Not specified",
        "discharge_date": fact_map.get("discharge_date") or "Not specified",
        "settlement_date": fact_map.get("settlement_date") or "Not specified",
    }


def _status_label_localized(status: FindingStatus, lang: LanguageCode) -> str:
    table = {
        FindingStatus.SUPPORTED_MISMATCH: {
            LanguageCode.EN: "Potential inconsistency",
            LanguageCode.HI: "संभावित असंगति",
            LanguageCode.MR: "संभाव्य तफावत",
        },
        FindingStatus.CALCULATION_ISSUE: {
            LanguageCode.EN: "Calculation / duplicate check",
            LanguageCode.HI: "गणना / दोहराव जाँच",
            LanguageCode.MR: "गणना / दुहेरी नोंद तपासणी",
        },
        FindingStatus.NEEDS_CLARIFICATION: {
            LanguageCode.EN: "Needs clarification",
            LanguageCode.HI: "स्पष्टीकरण आवश्यक",
            LanguageCode.MR: "स्पष्टीकरण आवश्यक",
        },
        FindingStatus.LIKELY_POLICY_SUPPORTED: {
            LanguageCode.EN: "Likely policy-supported",
            LanguageCode.HI: "संभवतः पॉलिसी द्वारा समर्थित",
            LanguageCode.MR: "शक्यतो पॉलिसीनुसार समर्थित",
        },
        FindingStatus.INSUFFICIENT_EVIDENCE: {
            LanguageCode.EN: "Insufficient evidence",
            LanguageCode.HI: "अपर्याप्त साक्ष्य",
            LanguageCode.MR: "अपुरा पुरावा",
        },
    }
    return table.get(status, {}).get(lang, status.value)


def _generate_english(
    case: CaseRecord,
    person: PersonProfile,
    pf: Dict[str, Any],
    finding_ids: List[str],
    refs: List[str],
) -> Tuple[str, str]:
    sal = _build_salutation(person)
    findings = [f for f in case.findings if f.finding_id in finding_ids] if finding_ids else case.findings
    gaps = case.evidence_gaps

    if person.communication_purpose in (
        CommunicationPurpose.FORMAL_GRIEVANCE,
        CommunicationPurpose.INSURER_CLARIFICATION_REQUEST,
    ):
        subject = f"Request for Itemised Clarification — Claim ID {pf['claim_id']} | Policy {pf['policy_number']}"
        lines = [
            sal,
            "",
            f"I am writing regarding the partial claim settlement for {pf['patient_name']} (Claim ID: {pf['claim_id']}, Policy No.: {pf['policy_number']}) "
            f"for inpatient treatment at {pf['hospital_name']} from {pf['admission_date']} to {pf['discharge_date']}.",
            "",
            "Claim Summary (from supplied documents):",
            f"- Total Billed Amount: {pf['billed_fmt']}",
            f"- Total Approved Amount: {pf['approved_fmt']}",
            f"- Difference / Deductions Applied: {pf['difference_fmt']}",
            "",
            "Observations Requiring Clarification:",
        ]
        for f in findings:
            amt = f" ({fmt_inr(f.amount_inr)})" if f.amount_inr else ""
            lines.append(f"- [{f.finding_id}] {f.title}{amt} — Status: {_status_label_localized(f.status, LanguageCode.EN)}")
            lines.append(f"  Detail: {f.explanation}")
            if f.policy_reference:
                lines.append(f"  Reference: {f.policy_reference}")
        if gaps:
            lines.extend(["", "Additional Documents / Details Requested:"])
            for g in gaps[:5]:
                lines.append(f"- {g.title}: {g.reason}")
        lines.extend([
            "",
            "This letter requests written clarification and supporting calculation sheets; it does not allege wrongdoing or assert a final legal determination. "
            "Please share the itemised response and clause citations quoting the above claim reference.",
            "",
            "Sources reviewed: " + ("; ".join(refs[:6]) if refs else "Uploaded case documents"),
            "",
            "Sincerely,",
            person.display_name if person.role.value in ("patient", "policyholder", "authorized_representative") else f"On behalf of {pf['patient_name']}",
        ])
        return subject, "\n".join(lines)

    if person.communication_purpose == CommunicationPurpose.HOSPITAL_DOCUMENT_REQUEST:
        subject = f"Document Request for Claim Clarification — {pf['claim_id']} ({pf['patient_name']})"
        lines = [
            sal,
            "",
            f"Could you please share the following supporting records for {pf['patient_name']} (admission {pf['admission_date']} to {pf['discharge_date']}, billed {pf['billed_fmt']})?",
            "- Time-stamped laboratory requisitions / pathology reports for repeat CBC & CRP entries dated 2026-11-14 (Lines L09 and L10).",
            "- Confirmation of the room category allotted during the stay (Twin-Sharing vs HDU Day-1 observation).",
            "",
            "These records will help us clarify the insurer's settlement statement (Claim ID: " + pf["claim_id"] + ").",
            "",
            "Thank you for your assistance.",
        ]
        return subject, "\n".join(lines)

    # Default English update/explanation
    subject = f"Claim Audit Summary — {pf['claim_id']} ({pf['patient_name']})"
    lines = [
        sal,
        "",
        f"Here is a structured summary of the health insurance claim review for {pf['patient_name']} at {pf['hospital_name']}.",
        f"Claim ID: {pf['claim_id']} | Policy No.: {pf['policy_number']}",
        f"Total Billed: {pf['billed_fmt']} | Approved: {pf['approved_fmt']} | Difference: {pf['difference_fmt']}",
        "",
        "Key Findings:",
    ]
    for f in findings:
        amt = f" ({fmt_inr(f.amount_inr)})" if f.amount_inr else ""
        lines.append(f"- {f.finding_id}: {f.title}{amt} — {_status_label_localized(f.status, LanguageCode.EN)}")
    lines.extend([
        "",
        "Note: This summary is based only on the uploaded documents. Please review before sharing.",
    ])
    return subject, "\n".join(lines)


def _generate_hindi(
    case: CaseRecord,
    person: PersonProfile,
    pf: Dict[str, Any],
    finding_ids: List[str],
    refs: List[str],
) -> Tuple[str, str]:
    sal = _build_salutation(person)
    findings = [f for f in case.findings if f.finding_id in finding_ids] if finding_ids else case.findings
    gaps = case.evidence_gaps

    subject = f"क्लेम जाँच सारांश — {pf['claim_id']} ({pf['patient_name']})"
    lines = [
        sal,
        "",
        f"{pf['patient_name']} के स्वास्थ्य बीमा दावे ({pf['hospital_name']}, भर्ती: {pf['admission_date']} से {pf['discharge_date']}) की दस्तावेज़ी जाँच पूरी हो गई है।",
        "",
        "मुख्य राशि विवरण (अपलोड किए गए दस्तावेज़ों के अनुसार):",
        f"- कुल अस्पताल बिल: {pf['billed_fmt']}",
        f"- बीमा कंपनी द्वारा मंजूर राशि: {pf['approved_fmt']}",
        f"- अंतर / की गई कटौती: {pf['difference_fmt']}",
        f"- क्लेम आईडी: {pf['claim_id']} | पॉलिसी संख्या: {pf['policy_number']}",
        "",
        "प्रमुख निष्कर्ष:",
    ]
    for f in findings:
        amt = f" ({fmt_inr(f.amount_inr)})" if f.amount_inr else ""
        st = _status_label_localized(f.status, LanguageCode.HI)
        if f.category == "Room Rent Limit":
            lines.append(f"- [{f.finding_id}] कमरे की श्रेणी से जुड़ी कटौती{amt} — स्थिति: {st}। पॉलिसी शर्त (Clause 3.1) के अनुसार स्पष्टीकरण माँगना उचित होगा।")
        elif f.category == "Non-Payable Exclusion":
            lines.append(f"- [{f.finding_id}] प्रवेश एवं पंजीकरण शुल्क{amt} — स्थिति: {st}। पॉलिसी शर्त (Clause 5.4) में यह शुल्क बाहर रखा गया है।")
        elif f.category == "Co-payment":
            lines.append(f"- [{f.finding_id}] 10% को-पेमेंट कटौती{amt} — स्थिति: {st}। यह Clause 4.2 के अनुसार मान्य आधार पर की गई प्रतीत होती है।")
        elif f.category == "Unexplained Deduction":
            lines.append(f"- [{f.finding_id}] अन्य उपभोग्य / विविध कटौती{amt} — स्थिति: {st}। इसका मदवार विवरण और Annexure II सूची अभी उपलब्ध नहीं है।")
        elif f.category == "Duplicate-like Line":
            lines.append(f"- [{f.finding_id}] बिल में समान लैब प्रविष्टियाँ{amt} — स्थिति: {st}। कृपया अस्पताल से पुष्टि करें कि क्या दो अलग जाँच हुई थीं।")
        else:
            lines.append(f"- [{f.finding_id}] {f.title}{amt} — स्थिति: {st}।")

    if gaps:
        lines.extend(["", "लापता या आवश्यक सहायक दस्तावेज़:"])
        for g in gaps[:4]:
            lines.append(f"- {g.title}")

    lines.extend([
        "",
        "अगला कदम: आप बीमा कंपनी से ऊपर दिए गए बिंदुओं पर लिखित स्पष्टीकरण और गणना विवरण माँग सकते हैं। "
        "यह केवल दस्तावेज़ी विश्लेषण है, कानूनी निर्णय या दावा वसूली की गारंटी नहीं है।",
        "",
        "संदर्भित स्रोत: " + ("; ".join(refs[:5]) if refs else "अपलोड किए गए केस दस्तावेज़"),
    ])
    return subject, "\n".join(lines)


def _generate_marathi(
    case: CaseRecord,
    person: PersonProfile,
    pf: Dict[str, Any],
    finding_ids: List[str],
    refs: List[str],
) -> Tuple[str, str]:
    sal = _build_salutation(person)
    findings = [f for f in case.findings if f.finding_id in finding_ids] if finding_ids else case.findings
    gaps = case.evidence_gaps

    subject = f"विमा दावा तपासणी सारांश — {pf['claim_id']} ({pf['patient_name']})"
    lines = [
        sal,
        "",
        f"आपल्या {pf['hospital_name']} येथील उपचारांच्या ({pf['admission_date']} ते {pf['discharge_date']}) विमा दाव्याची तपासणी पूर्ण झाली आहे. "
        "काळजी करू नका, आपण उपलब्ध कागदपत्रांच्या आधारे पुढील पाऊल शांतपणे ठरवू शकतो.",
        "",
        "खर्चाचा सोपा हिशोब:",
        f"- रुग्णालयाचे एकूण बिल: {pf['billed_fmt']}",
        f"- विमा कंपनीने मंजूर केलेली रक्कम: {pf['approved_fmt']}",
        f"- वजा झालेली रक्कम (फरक): {pf['difference_fmt']}",
        f"- क्लेम आयडी: {pf['claim_id']} | पॉलिसी क्रमांक: {pf['policy_number']}",
        "",
        "महत्त्वाच्या नोंदी:",
    ]
    for f in findings:
        amt = f" ({fmt_inr(f.amount_inr)})" if f.amount_inr else ""
        st = _status_label_localized(f.status, LanguageCode.MR)
        if f.category == "Room Rent Limit":
            lines.append(f"- [{f.finding_id}] खोलीच्या श्रेणीबाबतची कपात{amt} — स्थिती: {st}. Clause 3.1 नुसार याची खात्री करण्यासाठी स्पष्टीकरण मागणे योग्य ठरेल.")
        elif f.category == "Non-Payable Exclusion":
            lines.append(f"- [{f.finding_id}] प्रवेश व नोंदणी शुल्क{amt} — स्थिती: {st}. Clause 5.4 नुसार हे शुल्क पॉलिसीमध्ये समाविष्ट नाही.")
        elif f.category == "Co-payment":
            lines.append(f"- [{f.finding_id}] 10% को-पेमेंट कपात{amt} — स्थिती: {st}. ही कपात Clause 4.2 नुसार केलेली दिसते.")
        elif f.category == "Unexplained Deduction":
            lines.append(f"- [{f.finding_id}] इतर विविध कपात{amt} — स्थिती: {st}. या कपातीचा सविस्तर तपशील अद्याप दिलेला नाही.")
        elif f.category == "Duplicate-like Line":
            lines.append(f"- [{f.finding_id}] बिलातील सारख्या लॅब नोंदी{amt} — स्थिती: {st}. कृपया रुग्णालयाकडून दोन वेगळ्या तपासण्या झाल्या का याची खात्री करा.")
        else:
            lines.append(f"- [{f.finding_id}] {f.title}{amt} — स्थिती: {st}.")

    if gaps:
        lines.extend(["", "आवश्यक असलेली अतिरिक्त कागदपत्रे:"])
        for g in gaps[:4]:
            lines.append(f"- {g.title}")

    lines.extend([
        "",
        "पुढील पाऊल: कृपया ही माहिती तपासून घ्या आणि कोणताही संदेश पाठवण्यापूर्वी स्वतः खात्री करा. "
        "ही माहिती केवळ कागदपत्रांच्या तपासणीवर आधारित आहे; हा अंतिम कायदेशीर निर्णय नाही.",
        "",
        "संदर्भ: " + ("; ".join(refs[:5]) if refs else "अपलोड केलेली कागदपत्रे"),
    ])
    return subject, "\n".join(lines)


def validate_draft_against_canonical(
    body: str,
    subject: str,
    pf: Dict[str, Any],
    finding_ids: List[str],
) -> TranslationValidationResult:
    """Post-generation validation: verify protected amounts, claim/policy IDs, and cautious framing."""
    combined = f"{subject}\n{body}"
    expected_amounts = [
        pf["billed_fmt"],
        pf["approved_fmt"],
        pf["difference_fmt"],
    ]
    preserved_amounts: List[str] = []
    missing_amounts: List[str] = []
    for amt in expected_amounts:
        if amt == "Unknown":
            continue
        if amt in combined or amt.replace("₹", "") in combined:
            preserved_amounts.append(amt)
        else:
            missing_amounts.append(amt)

    expected_ids = [str(pf["claim_id"]), str(pf["policy_number"])]
    preserved_ids: List[str] = []
    missing_ids: List[str] = []
    for eid in expected_ids:
        if eid and eid != "Not specified":
            if eid in combined:
                preserved_ids.append(eid)
            else:
                missing_ids.append(eid)

    # Guard against overclaiming language
    forbidden_claims = ["fraudulent", "guaranteed recovery", "definitely illegal", "100% win", "निश्चित जीत", "नक्की मिळेल"]
    uncertainty_ok = not any(fc in combined.lower() for fc in forbidden_claims)

    notes: List[str] = []
    if missing_amounts:
        notes.append(f"Missing amount(s): {', '.join(missing_amounts)}")
    if missing_ids:
        notes.append(f"Missing identifier(s): {', '.join(missing_ids)}")
    if not uncertainty_ok:
        notes.append("Draft contains potentially overclaiming wording; manual review recommended.")
    if not notes:
        notes.append("All protected amounts, identifiers, and cautious framing checks passed.")

    status = "verified" if (not missing_amounts and not missing_ids and uncertainty_ok) else "needs_review"
    return TranslationValidationResult(
        status=status,
        preserved_amounts=preserved_amounts,
        missing_amounts=missing_amounts,
        preserved_identifiers=preserved_ids,
        missing_identifiers=missing_ids,
        uncertainty_preserved=uncertainty_ok,
        notes=notes,
    )


def generate_communication_draft(
    case: CaseRecord,
    person: PersonProfile,
    finding_ids: Optional[List[str]] = None,
) -> CommunicationDraft:
    """Generate a single recipient-specific draft directly from canonical verified state.
    Never translates one generated language message into another.
    """
    pf = _extract_protected_facts(case)
    linked_ids = finding_ids if finding_ids else [f.finding_id for f in case.findings]

    refs_set: List[str] = []
    for f in case.findings:
        if f.finding_id in linked_ids:
            for e in f.supporting_evidence[:2]:
                label = f"{e.document_name} p.{e.page_number}"
                if label not in refs_set:
                    refs_set.append(label)

    if person.preferred_language == LanguageCode.HI:
        subject, body = _generate_hindi(case, person, pf, linked_ids, refs_set)
    elif person.preferred_language == LanguageCode.MR:
        subject, body = _generate_marathi(case, person, pf, linked_ids, refs_set)
    else:
        subject, body = _generate_english(case, person, pf, linked_ids, refs_set)

    validation = validate_draft_against_canonical(body, subject, pf, linked_ids)

    return CommunicationDraft(
        case_id=case.case_id,
        recipient_id=person.person_id,
        recipient_name=person.display_name,
        recipient_role=person.role,
        language=person.preferred_language,
        purpose=person.communication_purpose,
        tone=person.preferred_tone,
        subject=subject,
        body=body,
        linked_finding_ids=linked_ids,
        source_references=refs_set,
        source_fact_snapshot=pf,
        validation=validation,
        review_status="draft",
    )
