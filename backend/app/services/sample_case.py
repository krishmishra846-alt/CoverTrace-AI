from __future__ import annotations

import shutil
from pathlib import Path
from typing import Optional

from app.core.config import settings
from app.core.storage import case_store
from app.models.schemas import (
    CaseDocument,
    CaseRecord,
    CaseStatus,
    CaseType,
    CommunicationPurpose,
    CommunicationTone,
    GenderPreference,
    LanguageCode,
    PersonProfile,
    PersonRole,
    WorkspaceMode,
)
from app.services.audit_rules import extract_case_facts
from app.services.pdf_extract import classify_document, extract_pdf_pages

SAMPLE_CASE_ID = "CT-2048"


def load_sample_case(run_reset: bool = False) -> CaseRecord:
    """Create or reset the repeatable synthetic sample case (CT-2048) with 4 PDFs."""
    existing = case_store.get(SAMPLE_CASE_ID)
    if existing and not run_reset:
        return existing

    if existing and run_reset:
        case_store.delete(SAMPLE_CASE_ID)

    pdf_dir: Path = settings.SAMPLE_PDFS_DIR
    pdf_names = [
        "Health_Policy_Schedule.pdf",
        "CityCare_Hospital_Invoice.pdf",
        "Discharge_Summary.pdf",
        "Settlement_Letter.pdf",
    ]

    case = CaseRecord(
        case_id=SAMPLE_CASE_ID,
        title="CityCare Hospital — Partial Settlement Review",
        case_type=CaseType.PARTIAL_SETTLEMENT,
        case_status=CaseStatus.DOCUMENTS_READY,
        insurer_name="Suraksha Health Assurance Ltd.",
        hospital_name="CityCare Multispeciality Hospital, Pune",
        claim_reference="CLM-2026-0481",
        policyholder_alias="Ananya Mishra",
        workspace_mode=WorkspaceMode.DEMO,
        is_sample=True,
    )

    upload_dir = case_store.case_upload_dir(SAMPLE_CASE_ID)
    for name in pdf_names:
        src = pdf_dir / name
        if not src.exists():
            continue
        dst = upload_dir / name
        shutil.copy2(src, dst)
        doc_record = CaseDocument(
            case_id=SAMPLE_CASE_ID,
            filename=name,
            stored_path=str(dst),
            file_size_bytes=dst.stat().st_size,
            mime_type="application/pdf",
        )
        pages, warnings = extract_pdf_pages(dst, doc_record.document_id)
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

    # Pre-seed 3 people demonstrating CoverTrace Connect (Marathi, Hindi, English)
    case.people = [
        PersonProfile(
            case_id=SAMPLE_CASE_ID,
            display_name="Ananya Mishra",
            role=PersonRole.PATIENT,
            preferred_language=LanguageCode.MR,
            communication_purpose=CommunicationPurpose.PATIENT_EXPLANATION,
            preferred_tone=CommunicationTone.SIMPLE,
            gender_preference=GenderPreference.PREFER_NOT_TO_SAY,
        ),
        PersonProfile(
            case_id=SAMPLE_CASE_ID,
            display_name="Rahul Mishra",
            role=PersonRole.FAMILY_COORDINATOR,
            preferred_language=LanguageCode.HI,
            communication_purpose=CommunicationPurpose.FAMILY_UPDATE,
            preferred_tone=CommunicationTone.RESPECTFUL,
            gender_preference=GenderPreference.PREFER_NOT_TO_SAY,
        ),
        PersonProfile(
            case_id=SAMPLE_CASE_ID,
            display_name="Grievance Redressal Officer",
            role=PersonRole.INSURANCE_GRIEVANCE_CONTACT,
            preferred_language=LanguageCode.EN,
            communication_purpose=CommunicationPurpose.FORMAL_GRIEVANCE,
            preferred_tone=CommunicationTone.FORMAL,
            gender_preference=GenderPreference.PREFER_NOT_TO_SAY,
        ),
    ]

    case.extracted_facts = extract_case_facts(case.documents, case.document_pages)

    return case_store.create(case)
