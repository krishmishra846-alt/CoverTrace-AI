export type LanguageCode = "en" | "hi" | "mr";

export type CaseType =
  | "partial_settlement"
  | "claim_rejection"
  | "unexpected_deduction"
  | "unsure";

export type CaseStatus =
  | "draft"
  | "documents_ready"
  | "needs_review"
  | "analyzing"
  | "completed"
  | "partial"
  | "failed";

export type DocumentType =
  | "insurance_policy"
  | "policy_schedule"
  | "customer_info_sheet"
  | "hospital_invoice"
  | "discharge_summary"
  | "settlement_letter"
  | "rejection_letter"
  | "supporting_receipt"
  | "unknown";

export type FindingStatus =
  | "supported_mismatch"
  | "calculation_issue"
  | "needs_clarification"
  | "likely_policy_supported"
  | "insufficient_evidence";

export type ConfidenceLevel = "high" | "medium" | "low";

export type PersonRole =
  | "patient"
  | "policyholder"
  | "family_coordinator"
  | "family_member"
  | "authorized_representative"
  | "hospital_billing_contact"
  | "insurance_grievance_contact"
  | "other";

export type CommunicationPurpose =
  | "patient_explanation"
  | "family_update"
  | "claim_status_update"
  | "formal_grievance"
  | "insurer_clarification_request"
  | "hospital_document_request"
  | "missing_document_reminder"
  | "evidence_summary";

export type CommunicationTone =
  | "simple"
  | "respectful"
  | "professional"
  | "formal"
  | "concise";

export type GenderPreference =
  | "woman"
  | "man"
  | "non_binary"
  | "self_described"
  | "prefer_not_to_say";

export interface EvidenceCitation {
  document_id: string;
  document_name: string;
  page_number: number;
  quote: string;
  field_name?: string | null;
  surrounding_context?: string | null;
}

export interface DocumentPage {
  document_id: string;
  page_number: number;
  text: string;
  extraction_method: string;
  char_count: number;
  is_low_text: boolean;
  warnings: string[];
}

export interface CaseDocument {
  document_id: string;
  case_id: string;
  filename: string;
  file_size_bytes: number;
  mime_type: string;
  page_count: number;
  doc_type: DocumentType;
  classification_rationale: string;
  classification_indicators?: string[];
  classification_indicator_count?: number;
  classification_confidence: ConfidenceLevel;
  extraction_status: string;
  warnings: string[];
  uploaded_at: string;
}

export interface ExtractedFact {
  fact_id: string;
  field_key: string;
  label: string;
  value: string | null;
  verification_status: string;
  document_id: string | null;
  document_name: string | null;
  page_number: number | null;
  source_excerpt: string | null;
  confidence: ConfidenceLevel;
}

export interface PolicyClause {
  clause_id: string;
  heading: string;
  clause_number: string | null;
  exact_text: string;
  document_id: string;
  document_name: string;
  page_number: number;
  context_snippet: string;
  relevance_score: number;
}

export interface InvoiceLineItem {
  line_id: string;
  date: string | null;
  category: string;
  description: string;
  amount: string;
  document_id: string;
  document_name: string;
  page_number: number;
}

export interface FinancialCheckResult {
  check_id: string;
  label: string;
  formula: string;
  inputs: Record<string, string>;
  expected_value: string | null;
  reported_value: string | null;
  difference: string | null;
  classification: string;
  explanation: string;
  citations: EvidenceCitation[];
}

export interface FinancialSummary {
  currency: string;
  billed_amount: string | null;
  line_items_sum: string | null;
  claimed_amount: string | null;
  approved_amount: string | null;
  deducted_amount: string | null;
  total_difference: string | null;
  duplicate_candidates: Array<{
    line_ids: string[];
    date: string | null;
    description: string;
    amount_each: string;
    count: number;
    document_name: string;
    page_number: number;
    note: string;
  }>;
  checks: FinancialCheckResult[];
  line_items: InvoiceLineItem[];
}

export interface CounterEvidenceChallenge {
  challenge_id: string;
  finding_id: string;
  original_status: FindingStatus;
  revised_status: FindingStatus;
  strongest_counterargument: string;
  supporting_evidence: string[];
  counter_evidence: string[];
  unresolved_assumptions: string[];
  falsification_criteria: string;
  was_downgraded: boolean;
}

export interface AuditFinding {
  finding_id: string;
  title: string;
  category: string;
  status: FindingStatus;
  amount_inr: string | null;
  explanation: string;
  insurer_reason: string | null;
  policy_clause_id: string | null;
  policy_reference: string | null;
  supporting_evidence: EvidenceCitation[];
  counter_evidence: string[];
  missing_facts: string[];
  assumptions: string[];
  confidence_category: ConfidenceLevel;
  confidence_rationale: string;
  recommended_next_action: string;
  reviewed: boolean;
  challenge: CounterEvidenceChallenge | null;
}

export interface EvidenceGap {
  gap_id: string;
  title: string;
  importance: string;
  reason: string;
  suggested_document: string | null;
  is_mandatory: boolean;
}

export interface GrievancePack {
  executive_summary: string;
  claim_overview: Record<string, string>;
  issue_table: Array<{
    finding_id: string;
    title: string;
    status: string;
    amount: string;
    policy_reference: string;
    recommended_action: string;
  }>;
  missing_document_checklist: string[];
  clarification_questions: string[];
  editable_letter: string;
  evidence_index: Array<{
    finding_id: string;
    document_name: string;
    page_number: number;
    quote: string;
  }>;
  official_escalation_routes: Array<{
    step: string;
    title: string;
    description: string;
    url: string;
    note: string;
  }>;
  generated_at: string;
}

export interface ToolEvent {
  event_id: string;
  step_number: number;
  tool_name: string;
  action_label: string;
  status: string;
  started_at: string;
  ended_at: string | null;
  duration_ms: number | null;
  summary: string;
  source_ids: string[];
  runtime_mode: string;
}

export interface PersonProfile {
  person_id: string;
  case_id: string;
  display_name: string;
  role: PersonRole;
  preferred_language: LanguageCode;
  communication_purpose: CommunicationPurpose;
  preferred_tone: CommunicationTone;
  gender_preference: GenderPreference | null;
  self_described_gender: string | null;
  pronouns: string | null;
  honorific: string | null;
  created_at: string;
}

export interface TranslationValidationResult {
  status: "verified" | "needs_review";
  preserved_amounts: string[];
  missing_amounts: string[];
  preserved_identifiers: string[];
  missing_identifiers: string[];
  uncertainty_preserved: boolean;
  notes: string[];
}

export interface CommunicationDraft {
  draft_id: string;
  case_id: string;
  recipient_id: string;
  recipient_name: string;
  recipient_role: PersonRole;
  language: LanguageCode;
  purpose: CommunicationPurpose;
  tone: CommunicationTone;
  subject: string;
  body: string;
  linked_finding_ids: string[];
  source_references: string[];
  source_fact_snapshot: Record<string, string>;
  validation: TranslationValidationResult;
  review_status: string;
  created_at: string;
}

export interface CaseRecord {
  case_id: string;
  title: string;
  case_type: CaseType;
  case_status: CaseStatus;
  insurer_name: string | null;
  hospital_name: string | null;
  claim_reference: string | null;
  policyholder_alias: string | null;
  is_sample: boolean;
  runtime_mode: string;
  documents: CaseDocument[];
  document_pages: Record<string, DocumentPage[]>;
  extracted_facts: ExtractedFact[];
  policy_clauses: PolicyClause[];
  financial_summary: FinancialSummary | null;
  findings: AuditFinding[];
  counter_evidence: CounterEvidenceChallenge[];
  evidence_gaps: EvidenceGap[];
  grievance_pack: GrievancePack | null;
  people: PersonProfile[];
  communication_drafts: CommunicationDraft[];
  tool_events: ToolEvent[];
  review_status: string;
  created_at: string;
  updated_at: string;
}

export interface CaseSummaryItem {
  case_id: string;
  title: string;
  case_type: CaseType;
  case_status: CaseStatus;
  insurer_name: string | null;
  hospital_name: string | null;
  claim_reference: string | null;
  workspace_mode?: "demo" | "guest" | "real";
  retention_policy?: "immediate" | "24h" | "7d" | "manual";
  expires_at?: string | null;
  archived_at?: string | null;
  is_sample: boolean;
  document_count: number;
  finding_count: number;
  billed_amount: string | null;
  approved_amount: string | null;
  total_difference: string | null;
  runtime_mode: string;
  updated_at: string;
}
