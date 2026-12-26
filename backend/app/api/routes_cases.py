from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter, File, HTTPException, Request, Response, UploadFile, status

from app.agents.orchestrator import run_audit_agent
from app.core.storage import case_store
from app.core.workspace_auth import (
    authorize_case_access,
    compute_expiry_iso,
    get_authenticated_user_id,
    get_guest_session_hash,
    issue_guest_session_cookie,
)
from app.models.schemas import (
    CaseDocument,
    CaseRecord,
    CaseStatus,
    CaseSummaryItem,
    CommunicationDraft,
    CreateCaseRequest,
    GenerateCommunicationsRequest,
    PersonCreateRequest,
    PersonProfile,
    PersonUpdateRequest,
    RetentionPolicy,
    ReviewUpdateRequest,
    UpdateCommunicationDraftRequest,
    WorkspaceMode,
    utc_now_iso,
)
from app.services.audit_rules import extract_case_facts
from app.services.communication import generate_communication_draft
from app.services.pdf_extract import (
    classify_document,
    extract_pdf_pages,
    render_page_png_bytes,
    validate_pdf_bytes,
)
from app.services.rate_limiter import _pseudonym, rate_limiter
from app.services.report_export import export_grievance_pack_pdf
from app.services.sample_case import load_sample_case

router = APIRouter(prefix="/api", tags=["cases"])


def _get_case_or_404(case_id: str) -> CaseRecord:
    case = case_store.get(case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Case '{case_id}' not found.")
    return case


def _to_summary(c: CaseRecord) -> CaseSummaryItem:
    fin = c.financial_summary
    return CaseSummaryItem(
        case_id=c.case_id,
        title=c.title,
        case_type=c.case_type,
        case_status=c.case_status,
        insurer_name=c.insurer_name,
        hospital_name=c.hospital_name,
        claim_reference=c.claim_reference,
        workspace_mode=c.workspace_mode,
        retention_policy=c.retention_policy,
        expires_at=c.expires_at,
        archived_at=c.archived_at,
        is_sample=c.is_sample,
        document_count=len(c.documents),
        finding_count=len(c.findings),
        billed_amount=fin.billed_amount if fin else None,
        approved_amount=fin.approved_amount if fin else None,
        total_difference=fin.total_difference if fin else None,
        runtime_mode=c.runtime_mode,
        updated_at=c.updated_at,
    )


@router.post("/sample/load", response_model=CaseRecord)
def api_load_sample_case():
    return load_sample_case(run_reset=False)


@router.post("/sample/reset", response_model=CaseRecord)
def api_reset_sample_case():
    return load_sample_case(run_reset=True)


@router.post("/cases", response_model=CaseRecord, status_code=status.HTTP_201_CREATED)
def create_case(payload: CreateCaseRequest, request: Request, response: Response):
    # Enforce explicit consent when acting on behalf of another person
    if payload.acting_on_behalf and not payload.consent_acknowledged:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Policyholder consent acknowledgement is required when handling a claim on behalf of another person.",
        )

    # Never allow creating synthetic demo cases via user create endpoint
    mode = payload.workspace_mode
    if mode == WorkspaceMode.DEMO:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo cases cannot be created via the user API. Use /api/sample/load.",
        )

    owner_id = None
    guest_hash = None
    retention = payload.retention_policy
    expires_at = None

    if mode == WorkspaceMode.REAL:
        uid = get_authenticated_user_id(request)
        if not uid:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required to create a Real Workspace case.",
            )
        owner_id = uid
        expires_at = compute_expiry_iso(retention.value)
    else:
        # Guest mode — enforce server-side HttpOnly session cookie & 24h expiry
        guest_hash = get_guest_session_hash(request)
        if not guest_hash:
            guest_hash = issue_guest_session_cookie(response)
        retention = RetentionPolicy.HOURS_24
        expires_at = compute_expiry_iso("24h")

    title = (payload.title or "").strip()
    if not title:
        if payload.hospital_name:
            title = f"{payload.hospital_name} — {payload.case_type.value.replace('_', ' ').title()}"
        else:
            title = f"Claim Review — {payload.case_type.value.replace('_', ' ').title()}"
    case = CaseRecord(
        title=title,
        case_type=payload.case_type,
        workspace_mode=mode,
        owner_id=owner_id,
        guest_session_hash=guest_hash,
        retention_policy=retention,
        expires_at=expires_at,
        acting_on_behalf=payload.acting_on_behalf,
        consent_version=payload.consent_version or ("v1.0" if payload.acting_on_behalf else None),
        consent_acknowledged_at=utc_now_iso() if payload.acting_on_behalf else None,
        insurer_name=payload.insurer_name,
        hospital_name=payload.hospital_name,
        claim_reference=payload.claim_reference,
        policyholder_alias=payload.policyholder_alias,
    )
    return case_store.create(case)


@router.get("/cases", response_model=List[CaseSummaryItem])
def list_cases(request: Request, mode: str = ""):
    """List strictly authorized cases only. Never leaks real cases to demo/guest or vice versa."""
    uid = get_authenticated_user_id(request)
    guest_hash = get_guest_session_hash(request)

    visible: List[CaseSummaryItem] = []
    for c in case_store.list_all():
        if mode == "demo":
            if c.workspace_mode == WorkspaceMode.DEMO:
                visible.append(_to_summary(c))
        elif mode == "guest":
            if c.workspace_mode == WorkspaceMode.GUEST and guest_hash and c.guest_session_hash == guest_hash:
                visible.append(_to_summary(c))
        elif mode == "real":
            if c.workspace_mode == WorkspaceMode.REAL and uid and c.owner_id == uid:
                visible.append(_to_summary(c))
        else:
            # Default: demo sample + caller's own guest/real cases only (strictly isolated)
            if c.workspace_mode == WorkspaceMode.DEMO:
                visible.append(_to_summary(c))
            elif c.workspace_mode == WorkspaceMode.GUEST and guest_hash and c.guest_session_hash == guest_hash:
                visible.append(_to_summary(c))
            elif c.workspace_mode == WorkspaceMode.REAL and uid and c.owner_id == uid:
                visible.append(_to_summary(c))
    return visible


@router.get("/cases/{case_id}", response_model=CaseRecord)
def get_case(case_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    return case


@router.delete("/cases/{case_id}")
def delete_case(case_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    deleted = case_store.delete(case_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Case '{case_id}' not found.")
    return {"deleted": True, "case_id": case_id, "storage_purged": True}


@router.post("/cases/{case_id}/documents", response_model=List[CaseDocument])
async def upload_documents(case_id: str, request: Request, files: List[UploadFile] = File(...)):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    if not files:
        raise HTTPException(status_code=400, detail="Please attach at least one PDF file.")

    upload_dir = case_store.case_upload_dir(case_id)
    added: List[CaseDocument] = []

    for f in files:
        raw_bytes = await f.read()
        safe_name = Path(f.filename or "document.pdf").name
        try:
            validate_pdf_bytes(raw_bytes, safe_name)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=f"{safe_name}: {exc}") from exc

        doc_record = CaseDocument(
            case_id=case_id,
            filename=safe_name,
            stored_path="",
            file_size_bytes=len(raw_bytes),
            mime_type=f.content_type or "application/pdf",
        )
        dst = upload_dir / f"{doc_record.document_id}_{safe_name}"
        dst.write_bytes(raw_bytes)
        doc_record.stored_path = str(dst)

        try:
            pages, warnings = extract_pdf_pages(dst, doc_record.document_id)
        except ValueError as exc:
            dst.unlink(missing_ok=True)
            raise HTTPException(status_code=400, detail=f"{safe_name}: {exc}") from exc

        doc_record.page_count = len(pages)
        doc_record.warnings.extend(warnings)
        cls_info = classify_document(doc_record, pages)
        doc_record.doc_type = cls_info["doc_type"]
        doc_record.classification_confidence = cls_info["confidence"]
        doc_record.classification_rationale = str(cls_info["rationale"])
        doc_record.classification_indicators = list(cls_info.get("indicators", []))
        doc_record.classification_indicator_count = int(cls_info.get("indicator_count", 0))
        doc_record.warnings.extend(list(cls_info["warnings"]))

        case.documents.append(doc_record)
        case.document_pages[doc_record.document_id] = pages
        added.append(doc_record)

    # Refresh extracted facts preview so the user can review before running agent
    case.extracted_facts = extract_case_facts(case.documents, case.document_pages)
    if case.case_status == CaseStatus.DRAFT:
        case.case_status = CaseStatus.DOCUMENTS_READY
    case_store.save(case)
    return added


@router.get("/cases/{case_id}/documents", response_model=List[CaseDocument])
def list_documents(case_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    return case.documents


@router.get("/cases/{case_id}/documents/{document_id}/pages")
def get_document_pages(case_id: str, document_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    pages = case.document_pages.get(document_id)
    if pages is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    return {"document_id": document_id, "pages": pages}


@router.get("/cases/{case_id}/documents/{document_id}/pages/{page_number}/image")
def get_document_page_image(case_id: str, document_id: str, page_number: int, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    doc = next((d for d in case.documents if d.document_id == document_id), None)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    path = Path(doc.stored_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Stored PDF file not available.")
    try:
        png_bytes = render_page_png_bytes(path, page_number)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return Response(content=png_bytes, media_type="image/png")


@router.delete("/cases/{case_id}/documents/{document_id}")
def delete_document(case_id: str, document_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    doc = next((d for d in case.documents if d.document_id == document_id), None)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    Path(doc.stored_path).unlink(missing_ok=True)
    case.documents = [d for d in case.documents if d.document_id != document_id]
    case.document_pages.pop(document_id, None)
    case.extracted_facts = extract_case_facts(case.documents, case.document_pages) if case.documents else []
    case_store.save(case)
    return {"deleted": True, "document_id": document_id}


@router.post("/cases/{case_id}/analyze", response_model=CaseRecord)
def analyze_case(case_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    if not case.documents:
        raise HTTPException(status_code=400, detail="Please upload at least one PDF document before running the audit agent.")

    actor_key = _pseudonym(f"{case.workspace_mode.value}:{case.owner_id or case.guest_session_hash or 'demo'}")
    rate_limiter.acquire_audit_lease(actor_key, case_id)
    try:
        run_audit_agent(case)
        return case_store.save(case)
    finally:
        rate_limiter.release_audit_lease(actor_key, case_id)


@router.get("/cases/{case_id}/audit")
def get_audit(case_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    return {
        "case_id": case.case_id,
        "case_status": case.case_status,
        "runtime_mode": case.runtime_mode,
        "extracted_facts": case.extracted_facts,
        "policy_clauses": case.policy_clauses,
        "financial_summary": case.financial_summary,
        "findings": case.findings,
        "counter_evidence": case.counter_evidence,
        "evidence_gaps": case.evidence_gaps,
        "grievance_pack": case.grievance_pack,
        "tool_events": case.tool_events,
    }


@router.get("/cases/{case_id}/events")
def get_events(case_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    return {"case_id": case.case_id, "runtime_mode": case.runtime_mode, "events": case.tool_events}


@router.post("/cases/{case_id}/review", response_model=CaseRecord)
def save_review(case_id: str, payload: ReviewUpdateRequest, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    if payload.facts:
        updates_by_key = {item.get("field_key"): item for item in payload.facts if item.get("field_key")}
        for fact in case.extracted_facts:
            upd = updates_by_key.get(fact.field_key)
            if upd is not None and "value" in upd:
                if upd["value"] != fact.value:
                    fact.value = upd["value"]
                    fact.verification_status = "user_corrected"
                else:
                    fact.verification_status = upd.get("verification_status", "user_verified")

    if payload.reviewed_finding_ids is not None:
        rset = set(payload.reviewed_finding_ids)
        for f in case.findings:
            if f.finding_id in rset:
                f.reviewed = True

    if payload.editable_letter is not None and case.grievance_pack is not None:
        case.grievance_pack.editable_letter = payload.editable_letter

    if payload.review_status:
        case.review_status = payload.review_status

    return case_store.save(case)


@router.get("/cases/{case_id}/pack.pdf")
def download_pack_pdf(case_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    if not case.findings and not case.documents:
        raise HTTPException(status_code=400, detail="No audit data available to export.")
    pdf_bytes = export_grievance_pack_pdf(case)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="CoverTrace_{case.case_id}_Grievance_Pack.pdf"'},
    )


# ---- CoverTrace Connect: People & Multilingual Communication ----

@router.post("/cases/{case_id}/people", response_model=PersonProfile, status_code=status.HTTP_201_CREATED)
def add_person(case_id: str, payload: PersonCreateRequest, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    person = PersonProfile(case_id=case_id, **payload.model_dump())
    case.people.append(person)
    case_store.save(case)
    return person


@router.get("/cases/{case_id}/people", response_model=List[PersonProfile])
def list_people(case_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    return case.people


@router.patch("/cases/{case_id}/people/{person_id}", response_model=PersonProfile)
def update_person(case_id: str, person_id: str, payload: PersonUpdateRequest, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    person = next((p for p in case.people if p.person_id == person_id), None)
    if not person:
        raise HTTPException(status_code=404, detail="Person not found in this case.")
    update_data = payload.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        setattr(person, k, v)
    case_store.save(case)
    return person


@router.delete("/cases/{case_id}/people/{person_id}")
def delete_person(case_id: str, person_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    before = len(case.people)
    case.people = [p for p in case.people if p.person_id != person_id]
    if len(case.people) == before:
        raise HTTPException(status_code=404, detail="Person not found in this case.")
    case.communication_drafts = [d for d in case.communication_drafts if d.recipient_id != person_id]
    case_store.save(case)
    return {"deleted": True, "person_id": person_id}


@router.post("/cases/{case_id}/communications/generate", response_model=List[CommunicationDraft])
def generate_communications(case_id: str, payload: GenerateCommunicationsRequest, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    if not case.people:
        raise HTTPException(status_code=400, detail="Add at least one person before generating communications.")
    if not case.findings and case.documents:
        # Run audit first so communications are grounded in canonical findings
        run_audit_agent(case)

    targets = (
        [p for p in case.people if p.person_id in set(payload.recipient_ids)]
        if payload.recipient_ids
        else list(case.people)
    )
    if not targets:
        raise HTTPException(status_code=400, detail="No matching recipients found.")

    generated: List[CommunicationDraft] = []
    for person in targets:
        draft = generate_communication_draft(case, person, finding_ids=payload.finding_ids)
        # Replace previous draft for same recipient or append
        case.communication_drafts = [d for d in case.communication_drafts if d.recipient_id != person.person_id]
        case.communication_drafts.append(draft)
        generated.append(draft)

    case_store.save(case)
    return generated


@router.get("/cases/{case_id}/communications", response_model=List[CommunicationDraft])
def list_communications(case_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    return case.communication_drafts


@router.patch("/cases/{case_id}/communications/{draft_id}", response_model=CommunicationDraft)
def update_communication(case_id: str, draft_id: str, payload: UpdateCommunicationDraftRequest, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    draft = next((d for d in case.communication_drafts if d.draft_id == draft_id), None)
    if not draft:
        raise HTTPException(status_code=404, detail="Communication draft not found.")
    if payload.subject is not None:
        draft.subject = payload.subject
    if payload.body is not None:
        draft.body = payload.body
        draft.review_status = "edited"
    if payload.review_status is not None:
        draft.review_status = payload.review_status
    case_store.save(case)
    return draft


@router.post("/cases/{case_id}/communications/{draft_id}/review", response_model=CommunicationDraft)
def approve_communication(case_id: str, draft_id: str, request: Request):
    case = _get_case_or_404(case_id)
    authorize_case_access(case, request)
    draft = next((d for d in case.communication_drafts if d.draft_id == draft_id), None)
    if not draft:
        raise HTTPException(status_code=404, detail="Communication draft not found.")
    draft.review_status = "approved"
    case_store.save(case)
    return draft
