from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from uuid import uuid4

from pydantic import BaseModel, Field


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class WorkspaceMode(str, Enum):
    DEMO = "demo"
    GUEST = "guest"
    REAL = "real"


class RetentionPolicy(str, Enum):
    IMMEDIATE = "immediate"
    HOURS_24 = "24h"
    DAYS_7 = "7d"
    MANUAL = "manual"


class CaseType(str, Enum):
    PARTIAL_SETTLEMENT = "partial_settlement"
    CLAIM_REJECTION = "claim_rejection"
    UNEXPECTED_DEDUCTION = "unexpected_deduction"
    UNSURE = "unsure"


class CaseStatus(str, Enum):
    DRAFT = "draft"
    DOCUMENTS_READY = "documents_ready"
    NEEDS_REVIEW = "needs_review"
    ANALYZING = "analyzing"
    COMPLETED = "completed"
    PARTIAL = "partial"
    FAILED = "failed"


class DocumentType(str, Enum):
    INSURANCE_POLICY = "insurance_policy"
    POLICY_SCHEDULE = "policy_schedule"
    CUSTOMER_INFO_SHEET = "customer_info_sheet"
    HOSPITAL_INVOICE = "hospital_invoice"
    DISCHARGE_SUMMARY = "discharge_summary"
    SETTLEMENT_LETTER = "settlement_letter"
    REJECTION_LETTER = "rejection_letter"
    SUPPORTING_RECEIPT = "supporting_receipt"
    UNKNOWN = "unknown"


class ConfidenceLevel(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class FindingStatus(str, Enum):
    SUPPORTED_MISMATCH = "supported_mismatch"
    CALCULATION_ISSUE = "calculation_issue"
    NEEDS_CLARIFICATION = "needs_clarification"
    LIKELY_POLICY_SUPPORTED = "likely_policy_supported"
    INSUFFICIENT_EVIDENCE = "insufficient_evidence"


class LanguageCode(str, Enum):
    EN = "en"
    HI = "hi"
    MR = "mr"


class PersonRole(str, Enum):
    PATIENT = "patient"
    POLICYHOLDER = "policyholder"
    FAMILY_COORDINATOR = "family_coordinator"
    FAMILY_MEMBER = "family_member"
    AUTHORIZED_REPRESENTATIVE = "authorized_representative"
    HOSPITAL_BILLING_CONTACT = "hospital_billing_contact"
    INSURANCE_GRIEVANCE_CONTACT = "insurance_grievance_contact"
    OTHER = "other"


class CommunicationPurpose(str, Enum):
    PATIENT_EXPLANATION = "patient_explanation"
    FAMILY_UPDATE = "family_update"
    CLAIM_STATUS_UPDATE = "claim_status_update"
    FORMAL_GRIEVANCE = "formal_grievance"
    INSURER_CLARIFICATION_REQUEST = "insurer_clarification_request"
    HOSPITAL_DOCUMENT_REQUEST = "hospital_document_request"
    MISSING_DOCUMENT_REMINDER = "missing_document_reminder"
    EVIDENCE_SUMMARY = "evidence_summary"


class CommunicationTone(str, Enum):
    SIMPLE = "simple"
    RESPECTFUL = "respectful"
    PROFESSIONAL = "professional"
    FORMAL = "formal"
    CONCISE = "concise"


class GenderPreference(str, Enum):
    WOMAN = "woman"
    MAN = "man"
    NON_BINARY = "non_binary"
    SELF_DESCRIBED = "self_described"
    PREFER_NOT_TO_SAY = "prefer_not_to_say"


class EvidenceCitation(BaseModel):
    document_id: str
    document_name: str
    page_number: int
    quote: str
    field_name: Optional[str] = None
    surrounding_context: Optional[str] = None


class DocumentPage(BaseModel):
    document_id: str
    page_number: int
    text: str
    extraction_method: str = "pymupdf"
    char_count: int = 0
    is_low_text: bool = False
    warnings: List[str] = Field(default_factory=list)


class CaseDocument(BaseModel):
    document_id: str = Field(default_factory=lambda: f"doc-{uuid4().hex[:8]}")
    case_id: str
    filename: str
    stored_path: str
    file_size_bytes: int
    mime_type: str = "application/pdf"
    page_count: int = 0
    doc_type: DocumentType = DocumentType.UNKNOWN
    classification_rationale: str = ""
    classification_indicators: List[str] = Field(default_factory=list)
    classification_indicator_count: int = 0
    classification_confidence: ConfidenceLevel = ConfidenceLevel.LOW
    extraction_status: str = "extracted"
    warnings: List[str] = Field(default_factory=list)
    uploaded_at: str = Field(default_factory=utc_now_iso)


class ExtractedFact(BaseModel):
    fact_id: str = Field(default_factory=lambda: f"fact-{uuid4().hex[:6]}")
    field_key: str
    label: str
    value: Optional[str] = None
    verification_status: str = "ai_extracted"  # ai_extracted | user_verified | user_corrected | unknown
    document_id: Optional[str] = None
    document_name: Optional[str] = None
    page_number: Optional[int] = None
    source_excerpt: Optional[str] = None
    confidence: ConfidenceLevel = ConfidenceLevel.MEDIUM


class PolicyClause(BaseModel):
    clause_id: str = Field(default_factory=lambda: f"cl-{uuid4().hex[:6]}")
    heading: str
    clause_number: Optional[str] = None
    exact_text: str
    document_id: str
    document_name: str
    page_number: int
    context_snippet: str = ""
    relevance_score: float = 0.0


class InvoiceLineItem(BaseModel):
    line_id: str
    date: Optional[str] = None
    category: str
    description: str
    amount: str  # Exact Decimal string e.g. "42000.00"
    document_id: str
    document_name: str
    page_number: int


class FinancialCheckResult(BaseModel):
    check_id: str
    label: str
    formula: str
    inputs: Dict[str, str]
    expected_value: Optional[str] = None
    reported_value: Optional[str] = None
    difference: Optional[str] = None
    classification: str  # arithmetic_mismatch | policy_deduction | unexplained_difference | missing_source | matched
    explanation: str
    citations: List[EvidenceCitation] = Field(default_factory=list)


class FinancialSummary(BaseModel):
    currency: str = "INR"
    billed_amount: Optional[str] = None
    line_items_sum: Optional[str] = None
    claimed_amount: Optional[str] = None
    approved_amount: Optional[str] = None
    deducted_amount: Optional[str] = None
    total_difference: Optional[str] = None
    duplicate_candidates: List[Dict[str, Any]] = Field(default_factory=list)
    checks: List[FinancialCheckResult] = Field(default_factory=list)
    line_items: List[InvoiceLineItem] = Field(default_factory=list)


class CounterEvidenceChallenge(BaseModel):
    challenge_id: str = Field(default_factory=lambda: f"ch-{uuid4().hex[:6]}")
    finding_id: str
    original_status: FindingStatus
    revised_status: FindingStatus
    strongest_counterargument: str
    supporting_evidence: List[str] = Field(default_factory=list)
    counter_evidence: List[str] = Field(default_factory=list)
    unresolved_assumptions: List[str] = Field(default_factory=list)
    falsification_criteria: str = ""
    was_downgraded: bool = False


class AuditFinding(BaseModel):
    finding_id: str
    title: str
    category: str
    status: FindingStatus
    amount_inr: Optional[str] = None
    explanation: str
    insurer_reason: Optional[str] = None
    policy_clause_id: Optional[str] = None
    policy_reference: Optional[str] = None
    supporting_evidence: List[EvidenceCitation] = Field(default_factory=list)
    counter_evidence: List[str] = Field(default_factory=list)
    missing_facts: List[str] = Field(default_factory=list)
    assumptions: List[str] = Field(default_factory=list)
    confidence_category: ConfidenceLevel = ConfidenceLevel.MEDIUM
    confidence_rationale: str = ""
    recommended_next_action: str = ""
    reviewed: bool = False
    challenge: Optional[CounterEvidenceChallenge] = None


class EvidenceGap(BaseModel):
    gap_id: str = Field(default_factory=lambda: f"gap-{uuid4().hex[:6]}")
    title: str
    importance: str = "high"  # high | medium | low
    reason: str
    suggested_document: Optional[str] = None
    is_mandatory: bool = False


class GrievancePack(BaseModel):
    executive_summary: str = ""
    claim_overview: Dict[str, Any] = Field(default_factory=dict)
    issue_table: List[Dict[str, Any]] = Field(default_factory=list)
    missing_document_checklist: List[str] = Field(default_factory=list)
    clarification_questions: List[str] = Field(default_factory=list)
    editable_letter: str = ""
    evidence_index: List[Dict[str, Any]] = Field(default_factory=list)
    official_escalation_routes: List[Dict[str, str]] = Field(default_factory=list)
    generated_at: str = Field(default_factory=utc_now_iso)


class ToolEvent(BaseModel):
    event_id: str = Field(default_factory=lambda: f"evt-{uuid4().hex[:8]}")
    step_number: int
    tool_name: str
    action_label: str
    status: str  # running | completed | failed | skipped
    started_at: str
    ended_at: Optional[str] = None
    duration_ms: Optional[int] = None
    summary: str = ""
    source_ids: List[str] = Field(default_factory=list)
    runtime_mode: str = "deterministic_fallback"


class PersonProfile(BaseModel):
    person_id: str = Field(default_factory=lambda: f"per-{uuid4().hex[:8]}")
    case_id: str
    display_name: str
    role: PersonRole
    preferred_language: LanguageCode = LanguageCode.EN
    communication_purpose: CommunicationPurpose = CommunicationPurpose.PATIENT_EXPLANATION
    preferred_tone: CommunicationTone = CommunicationTone.RESPECTFUL
    gender_preference: Optional[GenderPreference] = None
    self_described_gender: Optional[str] = None
    pronouns: Optional[str] = None
    honorific: Optional[str] = None
    created_at: str = Field(default_factory=utc_now_iso)


class PersonCreateRequest(BaseModel):
    display_name: str = Field(..., min_length=1, max_length=120)
    role: PersonRole
    preferred_language: LanguageCode = LanguageCode.EN
    communication_purpose: CommunicationPurpose = CommunicationPurpose.PATIENT_EXPLANATION
    preferred_tone: CommunicationTone = CommunicationTone.RESPECTFUL
    gender_preference: Optional[GenderPreference] = None
    self_described_gender: Optional[str] = None
    pronouns: Optional[str] = None
    honorific: Optional[str] = None


class PersonUpdateRequest(BaseModel):
    display_name: Optional[str] = Field(None, min_length=1, max_length=120)
    role: Optional[PersonRole] = None
    preferred_language: Optional[LanguageCode] = None
    communication_purpose: Optional[CommunicationPurpose] = None
    preferred_tone: Optional[CommunicationTone] = None
    gender_preference: Optional[GenderPreference] = None
    self_described_gender: Optional[str] = None
    pronouns: Optional[str] = None
    honorific: Optional[str] = None


class TranslationValidationResult(BaseModel):
    status: str  # verified | needs_review
    preserved_amounts: List[str] = Field(default_factory=list)
    missing_amounts: List[str] = Field(default_factory=list)
    preserved_identifiers: List[str] = Field(default_factory=list)
    missing_identifiers: List[str] = Field(default_factory=list)
    uncertainty_preserved: bool = True
    notes: List[str] = Field(default_factory=list)


class CommunicationDraft(BaseModel):
    draft_id: str = Field(default_factory=lambda: f"drf-{uuid4().hex[:8]}")
    case_id: str
    recipient_id: str
    recipient_name: str
    recipient_role: PersonRole
    language: LanguageCode
    purpose: CommunicationPurpose
    tone: CommunicationTone
    subject: str
    body: str
    linked_finding_ids: List[str] = Field(default_factory=list)
    source_references: List[str] = Field(default_factory=list)
    source_fact_snapshot: Dict[str, Any] = Field(default_factory=dict)
    validation: TranslationValidationResult = Field(
        default_factory=lambda: TranslationValidationResult(status="verified")
    )
    review_status: str = "draft"  # draft | approved | edited
    created_at: str = Field(default_factory=utc_now_iso)


class CaseRecord(BaseModel):
    case_id: str = Field(default_factory=lambda: f"CT-{uuid4().hex[:6].upper()}")
    title: str = "New Claim Review"
    case_type: CaseType = CaseType.PARTIAL_SETTLEMENT
    case_status: CaseStatus = CaseStatus.DRAFT
    insurer_name: Optional[str] = None
    hospital_name: Optional[str] = None
    claim_reference: Optional[str] = None
    policyholder_alias: Optional[str] = None
    workspace_mode: WorkspaceMode = WorkspaceMode.REAL
    owner_id: Optional[str] = None
    guest_session_hash: Optional[str] = None
    retention_policy: RetentionPolicy = RetentionPolicy.MANUAL
    expires_at: Optional[str] = None
    archived_at: Optional[str] = None
    acting_on_behalf: bool = False
    consent_version: Optional[str] = None
    consent_acknowledged_at: Optional[str] = None
    is_sample: bool = False
    runtime_mode: str = "pending"
    documents: List[CaseDocument] = Field(default_factory=list)
    document_pages: Dict[str, List[DocumentPage]] = Field(default_factory=dict)
    extracted_facts: List[ExtractedFact] = Field(default_factory=list)
    policy_clauses: List[PolicyClause] = Field(default_factory=list)
    financial_summary: Optional[FinancialSummary] = None
    findings: List[AuditFinding] = Field(default_factory=list)
    counter_evidence: List[CounterEvidenceChallenge] = Field(default_factory=list)
    evidence_gaps: List[EvidenceGap] = Field(default_factory=list)
    grievance_pack: Optional[GrievancePack] = None
    people: List[PersonProfile] = Field(default_factory=list)
    communication_drafts: List[CommunicationDraft] = Field(default_factory=list)
    tool_events: List[ToolEvent] = Field(default_factory=list)
    review_status: str = "pending"
    created_at: str = Field(default_factory=utc_now_iso)
    updated_at: str = Field(default_factory=utc_now_iso)


class CreateCaseRequest(BaseModel):
    title: Optional[str] = None
    case_type: CaseType = CaseType.PARTIAL_SETTLEMENT
    workspace_mode: WorkspaceMode = WorkspaceMode.GUEST
    insurer_name: Optional[str] = None
    hospital_name: Optional[str] = None
    claim_reference: Optional[str] = None
    policyholder_alias: Optional[str] = None
    retention_policy: RetentionPolicy = RetentionPolicy.HOURS_24
    acting_on_behalf: bool = False
    consent_acknowledged: bool = False
    consent_version: Optional[str] = None


class MigrateGuestCaseRequest(BaseModel):
    confirmed: bool = False


class ReviewUpdateRequest(BaseModel):
    facts: Optional[List[Dict[str, Any]]] = None
    reviewed_finding_ids: Optional[List[str]] = None
    editable_letter: Optional[str] = None
    review_status: Optional[str] = None


class GenerateCommunicationsRequest(BaseModel):
    recipient_ids: Optional[List[str]] = None
    finding_ids: Optional[List[str]] = None


class UpdateCommunicationDraftRequest(BaseModel):
    subject: Optional[str] = None
    body: Optional[str] = None
    review_status: Optional[str] = None


class CaseSummaryItem(BaseModel):
    case_id: str
    title: str
    case_type: CaseType
    case_status: CaseStatus
    insurer_name: Optional[str] = None
    hospital_name: Optional[str] = None
    claim_reference: Optional[str] = None
    workspace_mode: WorkspaceMode = WorkspaceMode.REAL
    retention_policy: RetentionPolicy = RetentionPolicy.MANUAL
    expires_at: Optional[str] = None
    archived_at: Optional[str] = None
    is_sample: bool = False
    document_count: int = 0
    finding_count: int = 0
    billed_amount: Optional[str] = None
    approved_amount: Optional[str] = None
    total_difference: Optional[str] = None
    runtime_mode: str = "pending"
    updated_at: str
