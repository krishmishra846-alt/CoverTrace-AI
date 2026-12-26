from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from app.core.storage import case_store
from app.core.workspace_auth import authorize_case_access
from app.models.schemas import CaseRecord, LanguageCode
from app.services.audit_rules import fmt_inr
from app.services.rate_limiter import _pseudonym, rate_limiter

router = APIRouter(prefix="/api", tags=["assistant"])


class AssistantAskRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=600)
    language: LanguageCode = LanguageCode.EN


class AssistantAskResponse(BaseModel):
    case_id: str
    language: LanguageCode
    answer: str
    citations: List[str] = Field(default_factory=list)
    suggested_route: Optional[str] = None
    disclaimer: str


def _build_grounded_answer(case: CaseRecord, question: str, lang: LanguageCode) -> AssistantAskResponse:
    q = question.lower()
    fin = case.financial_summary
    billed = fmt_inr(fin.billed_amount) if fin and fin.billed_amount else "—"
    approved = fmt_inr(fin.approved_amount) if fin and fin.approved_amount else "—"
    diff = fmt_inr(fin.total_difference) if fin and fin.total_difference else "—"

    citations: List[str] = []
    for f in case.findings[:3]:
        if f.supporting_evidence:
            ev = f.supporting_evidence[0]
            citations.append(f"{ev.document_name} p.{ev.page_number}")

    # Missing documents / evidence gaps
    if any(k in q for k in ("missing", "gap", "document", "कागदपत्र", "दस्तावेज़", "गहाळ", "लापता")):
        gaps = [g.title for g in case.evidence_gaps[:4]]
        if lang == LanguageCode.MR:
            body = (
                f"या केसमध्ये {len(gaps)} गहाळ/अतिरिक्त कागदपत्रे आढळली: {', '.join(gaps)}."
                if gaps
                else "सध्या कोणतेही मोठे गहाळ कागदपत्र नोंदवलेले नाही."
            )
            return AssistantAskResponse(
                case_id=case.case_id,
                language=lang,
                answer=body,
                citations=citations,
                suggested_route=f"/workspace/{case.case_id}/audit",
                disclaimer="ही केवळ कागदपत्रांची माहिती आहे; अंतिम कायदेशीर निर्णय नाही.",
            )
        if lang == LanguageCode.HI:
            body = (
                f"इस केस में {len(gaps)} लापता/आवश्यक दस्तावेज़ मिले: {', '.join(gaps)}।"
                if gaps
                else "वर्तमान में कोई बड़ा लापता दस्तावेज़ दर्ज नहीं है।"
            )
            return AssistantAskResponse(
                case_id=case.case_id,
                language=lang,
                answer=body,
                citations=citations,
                suggested_route=f"/workspace/{case.case_id}/audit",
                disclaimer="यह केवल दस्तावेज़ी जानकारी है; अंतिम कानूनी निर्णय नहीं है।",
            )
        body = (
            f"I found {len(gaps)} missing or recommended document(s): {', '.join(gaps)}."
            if gaps
            else "No major missing documents are flagged right now."
        )
        return AssistantAskResponse(
            case_id=case.case_id,
            language=lang,
            answer=body,
            citations=citations,
            suggested_route=f"/workspace/{case.case_id}/audit",
            disclaimer="Evidence-based summary only — not legal advice.",
        )

    # Room rent / deduction / counter-evidence
    if any(k in q for k in ("room", "18500", "18,500", "deduct", "कपात", "कटौती", "खोली", "कमरा")):
        room_f = next((f for f in case.findings if "room" in f.title.lower() or "room" in f.category.lower()), None)
        if room_f:
            ev_list = [f"{e.document_name} p.{e.page_number}" for e in room_f.supporting_evidence[:2]]
            if lang == LanguageCode.MR:
                ans = (
                    f"₹18,500 ची खोलीच्या श्रेणीशी संबंधित कपात सध्या 'स्पष्टीकरण आवश्यक' स्थितीत आहे. "
                    f"मूळ पॉलिसीमध्ये एका दिवसाची कमाल मर्यादा ₹6,000 आहे, तर बिलात Twin-Sharing खोली ₹4,500/दिवस लावली आहे. "
                    f"रेड-टीम तपासणीत कोणतेही स्वतंत्र पृष्ठांकन (endorsement) नसल्याची खात्री करण्याचा सल्ला दिला आहे."
                )
            elif lang == LanguageCode.HI:
                ans = (
                    f"₹18,500 की कमरे की श्रेणी से जुड़ी कटौती अभी 'स्पष्टीकरण आवश्यक' स्थिति में है। "
                    f"मूल पॉलिसी में अधिकतम सीमा ₹6,000/दिन है, जबकि बिल में Twin-Sharing कमरा ₹4,500/दिन है। "
                    f"रेड-टीम जाँच के अनुसार किसी अलग एंडोर्समेंट की पुष्टि करना आवश्यक है।"
                )
            else:
                ans = (
                    f"The ₹18,500 room-category deduction is currently marked 'Needs clarification'. "
                    f"The base schedule allows up to ₹6,000/day while the invoice bills Twin-Sharing at ₹4,500/day. "
                    f"After red-team challenge, CoverTrace advises confirming no separate endorsement or HDU Day-1 tariff rule applies."
                )
            return AssistantAskResponse(
                case_id=case.case_id,
                language=lang,
                answer=ans,
                citations=ev_list,
                suggested_route=f"/workspace/{case.case_id}/evidence?finding={room_f.finding_id}",
                disclaimer="Evidence-based summary only — not legal advice.",
            )

    # Grievance / next step
    if any(k in q for k in ("grievance", "next", "letter", "तक्रार", "शिकायत", "पुढील", "अगला")):
        if lang == LanguageCode.MR:
            ans = (
                f"तुम्ही तक्रार कार्यक्षेत्रात तयार झालेला संपादन करण्यायोग्य मसुदा तपासू शकता, "
                f"किंवा Connect मधून रुग्ण, कुटुंबीय आणि विमा अधिकाऱ्यासाठी स्वतंत्र संदेश तयार करू शकता."
            )
        elif lang == LanguageCode.HI:
            ans = (
                f"आप शिकायत कार्यक्षेत्र में तैयार संपादन योग्य ड्राफ़्ट की समीक्षा कर सकते हैं, "
                f"या कनेक्ट से रोगी, परिवार और बीमा अधिकारी के लिए अलग संदेश बना सकते हैं।"
            )
        else:
            ans = (
                "You can review and edit the pre-drafted grievance letter in the Grievance Pack workspace, "
                "or generate tailored English, Hindi, and Marathi updates inside CoverTrace Connect."
            )
        return AssistantAskResponse(
            case_id=case.case_id,
            language=lang,
            answer=ans,
            citations=citations,
            suggested_route=f"/workspace/{case.case_id}/grievance",
            disclaimer="CoverTrace never submits grievances automatically.",
        )

    # Default case financial overview
    if lang == LanguageCode.MR:
        ans = (
            f"केस {case.case_id}: एकूण रुग्णालय बिल {billed}, विमा कंपनीने मंजूर केलेली रक्कम {approved}, "
            f"आणि स्पष्टीकरण आवश्यक असलेला फरक {diff} आहे. सध्या {len(case.findings)} निष्कर्ष नोंदवले आहेत."
        )
    elif lang == LanguageCode.HI:
        ans = (
            f"केस {case.case_id}: कुल अस्पताल बिल {billed}, बीमा कंपनी द्वारा मंजूर राशि {approved}, "
            f"और स्पष्टीकरण योग्य अंतर {diff} है। कुल {len(case.findings)} निष्कर्ष दर्ज हैं।"
        )
    else:
        ans = (
            f"Case {case.case_id}: Total hospital bill is {billed}, insurer approved {approved}, "
            f"leaving a difference of {diff} to explain across {len(case.findings)} finding(s)."
        )
    return AssistantAskResponse(
        case_id=case.case_id,
        language=lang,
        answer=ans,
        citations=citations,
        suggested_route=f"/workspace/{case.case_id}/audit",
        disclaimer="Evidence-based summary only — not legal advice.",
    )


@router.post("/cases/{case_id}/assistant/ask", response_model=AssistantAskResponse)
def ask_covertrace(case_id: str, payload: AssistantAskRequest, request: Request):
    case = case_store.get(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")
    authorize_case_access(case, request)

    actor_key = _pseudonym(f"{case.workspace_mode.value}:{case.owner_id or case.guest_session_hash or 'demo'}")
    rate_limiter.check_and_consume(f"ct:assistant:{actor_key}:rpm", 20, 60)

    return _build_grounded_answer(case, payload.question, payload.language)
