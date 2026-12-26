from __future__ import annotations

import re
from pathlib import Path
from typing import Dict, List, Tuple

import fitz  # PyMuPDF

from app.core.config import settings
from app.models.schemas import (
    CaseDocument,
    ConfidenceLevel,
    DocumentPage,
    DocumentType,
)

LOW_TEXT_CHAR_THRESHOLD = 40


def validate_pdf_bytes(file_bytes: bytes, filename: str) -> None:
    if not filename.lower().endswith(".pdf"):
        raise ValueError("Only PDF files are currently supported.")
    if len(file_bytes) == 0:
        raise ValueError("The uploaded PDF file is empty.")
    if len(file_bytes) > settings.MAX_UPLOAD_BYTES:
        raise ValueError(f"File exceeds the {settings.MAX_UPLOAD_MB} MB upload limit.")
    if not file_bytes.lstrip().startswith(b"%PDF"):
        raise ValueError("File content does not appear to be a valid PDF document.")


def extract_pdf_pages(file_path: Path, document_id: str) -> Tuple[List[DocumentPage], List[str]]:
    """Extract text page by page using PyMuPDF while preserving exact page numbers."""
    pages: List[DocumentPage] = []
    doc_warnings: List[str] = []

    try:
        doc = fitz.open(str(file_path))
    except Exception as exc:
        raise ValueError("Could not open PDF file. It may be corrupted or unsupported.") from exc

    try:
        if doc.is_encrypted:
            raise ValueError("Password-protected PDFs are not supported. Please upload an unlocked PDF.")
        if len(doc) == 0:
            raise ValueError("The PDF contains zero pages.")
        if len(doc) > settings.MAX_PDF_PAGES:
            doc_warnings.append(
                f"Document has {len(doc)} pages; only the first {settings.MAX_PDF_PAGES} pages were extracted."
            )

        page_limit = min(len(doc), settings.MAX_PDF_PAGES)
        for idx in range(page_limit):
            page = doc[idx]
            text = (page.get_text("text") or "").strip()
            char_count = len(text)
            is_low_text = char_count < LOW_TEXT_CHAR_THRESHOLD
            page_warnings: List[str] = []
            if is_low_text:
                page_warnings.append(
                    "Low extractable text detected. This page may be scanned or image-only and requires a clearer text PDF."
                )
            pages.append(
                DocumentPage(
                    document_id=document_id,
                    page_number=idx + 1,
                    text=text,
                    extraction_method="pymupdf",
                    char_count=char_count,
                    is_low_text=is_low_text,
                    warnings=page_warnings,
                )
            )
    finally:
        doc.close()

    low_count = sum(1 for p in pages if p.is_low_text)
    if low_count > 0:
        doc_warnings.append(
            f"{low_count} of {len(pages)} page(s) have little or no extractable text (possibly scanned)."
        )
    return pages, doc_warnings


def classify_document(doc: CaseDocument, pages: List[DocumentPage]) -> Dict[str, object]:
    """Classify a document using filename cues and extracted page text.
    Never silently guesses when signals are weak.
    """
    filename_l = doc.filename.lower()
    combined = "\n".join(p.text for p in pages[:4]).lower()
    haystack = f"{filename_l}\n{combined}"

    scores: Dict[DocumentType, Tuple[int, List[str]]] = {
        DocumentType.SETTLEMENT_LETTER: (0, []),
        DocumentType.REJECTION_LETTER: (0, []),
        DocumentType.POLICY_SCHEDULE: (0, []),
        DocumentType.INSURANCE_POLICY: (0, []),
        DocumentType.CUSTOMER_INFO_SHEET: (0, []),
        DocumentType.HOSPITAL_INVOICE: (0, []),
        DocumentType.DISCHARGE_SUMMARY: (0, []),
        DocumentType.SUPPORTING_RECEIPT: (0, []),
    }

    rules = [
        (DocumentType.SETTLEMENT_LETTER, ["settlement letter", "settlement statement", "deduction statement", "amount approved", "total deductions applied", "claim settlement"]),
        (DocumentType.REJECTION_LETTER, ["repudiation", "claim rejected", "claim declined", "rejection letter", "unable to admit the claim"]),
        (DocumentType.CUSTOMER_INFO_SHEET, ["customer information sheet", "cis", "key features"]),
        (DocumentType.POLICY_SCHEDULE, ["policy schedule", "sum insured", "policy period", "room rent eligibility", "co-payment"]),
        (DocumentType.INSURANCE_POLICY, ["insurance policy", "waiting period", "exclusion", "coverage terms", "endorsement", "clause 3", "clause 4"]),
        (DocumentType.HOSPITAL_INVOICE, ["hospital invoice", "itemised bill", "total billed amount", "inpatient hospital invoice", "bill summary", "line item", "invoice no"]),
        (DocumentType.DISCHARGE_SUMMARY, ["discharge summary", "clinical course", "condition at discharge", "primary diagnosis", "date of admission", "date of discharge"]),
        (DocumentType.SUPPORTING_RECEIPT, ["payment receipt", "pharmacy receipt", "received with thanks", "receipt no"]),
    ]

    for dtype, keywords in rules:
        hits = [kw for kw in keywords if kw in haystack]
        weight = len(hits)
        # Boost filename match slightly
        if any(tok in filename_l for tok in dtype.value.split("_")):
            weight += 1
        scores[dtype] = (weight, hits)

    ranked = sorted(scores.items(), key=lambda x: x[1][0], reverse=True)
    best_type, (best_score, best_hits) = ranked[0]
    second_score = ranked[1][1][0] if len(ranked) > 1 else 0

    warnings: List[str] = []
    if best_score == 0:
        return {
            "document_id": doc.document_id,
            "doc_type": DocumentType.UNKNOWN,
            "confidence": ConfidenceLevel.LOW,
            "rationale": "No strong policy, invoice, discharge, or settlement indicators were found.",
            "warnings": ["Document type could not be determined reliably. Please verify or relabel manually."],
        }

    if best_score >= 3 and best_score - second_score >= 1:
        confidence = ConfidenceLevel.HIGH
    elif best_score >= 2:
        confidence = ConfidenceLevel.MEDIUM
    else:
        confidence = ConfidenceLevel.LOW
        warnings.append("Classification signals are weak; please confirm document type.")

    if best_type in (DocumentType.POLICY_SCHEDULE, DocumentType.INSURANCE_POLICY) and second_score >= best_score - 1:
        # Prefer POLICY_SCHEDULE if both schedule and policy wording appear
        if scores[DocumentType.POLICY_SCHEDULE][0] > 0 and "policy schedule" in haystack:
            best_type = DocumentType.POLICY_SCHEDULE

    # Normalize snippet mentions without logging sensitive content
    rationale = (
        f"Matched {len(best_hits)} domain indicator(s): {', '.join(best_hits[:4])}."
        if best_hits
        else f"Filename matched {best_type.value.replace('_', ' ')}."
    )
    return {
        "document_id": doc.document_id,
        "doc_type": best_type,
        "confidence": confidence,
        "rationale": rationale,
        "indicators": [h.replace(" ", "_") for h in best_hits[:4]],
        "indicator_count": len(best_hits),
        "warnings": warnings,
    }


def extract_regex_field(pattern: str, text: str) -> str | None:
    match = re.search(pattern, text, flags=re.IGNORECASE)
    if not match:
        return None
    val = match.group(1).strip()
    return val if val else None


def render_page_png_bytes(file_path: Path, page_number: int, zoom: float = 1.6) -> bytes:
    """Render a single PDF page to PNG bytes for the split-pane Evidence Viewer."""
    doc = fitz.open(str(file_path))
    try:
        if page_number < 1 or page_number > len(doc):
            raise ValueError(f"Page number {page_number} out of range (1-{len(doc)}).")
        page = doc[page_number - 1]
        mat = fitz.Matrix(zoom, zoom)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        return pix.tobytes("png")
    finally:
        doc.close()
