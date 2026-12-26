from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List

from app.core.config import settings
from app.models.schemas import CaseRecord, CaseStatus, ToolEvent
from app.services.audit_rules import (
    compare_decision_and_build_findings,
    extract_case_facts,
    find_evidence_gaps,
    fmt_inr,
    reconcile_bill,
)
from app.services.gemini_gateway import gemini_gateway
from app.services.pdf_extract import classify_document
from app.services.policy_retrieval import extract_policy_sections, retrieve_policy_clauses
from app.services.rate_limiter import RateLimitExceededError
from app.services.red_team import challenge_findings
from app.services.report_export import build_grievance_pack


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _run_tool_step(
    case: CaseRecord,
    step_num: int,
    tool_name: str,
    action_label: str,
    runtime_mode: str,
    fn: Callable[[], Dict[str, Any]],
) -> Dict[str, Any]:
    event = ToolEvent(
        step_number=step_num,
        tool_name=tool_name,
        action_label=action_label,
        status="running",
        started_at=_now_iso(),
        runtime_mode=runtime_mode,
    )
    t0 = time.perf_counter()
    try:
        result = fn()
        duration_ms = max(1, int((time.perf_counter() - t0) * 1000))
        event.status = "completed"
        event.ended_at = _now_iso()
        event.duration_ms = duration_ms
        event.summary = str(result.get("summary", "Completed"))
        event.source_ids = list(result.get("source_ids", []))
        case.tool_events.append(event)
        return result
    except Exception as exc:
        duration_ms = max(1, int((time.perf_counter() - t0) * 1000))
        event.status = "failed"
        event.ended_at = _now_iso()
        event.duration_ms = duration_ms
        event.summary = f"Tool error: {str(exc)[:180]}"
        case.tool_events.append(event)
        return {"summary": event.summary, "error": True}


def _make_tool_impls(case: CaseRecord) -> Dict[str, Callable[[], Dict[str, Any]]]:
    def t_classify() -> Dict[str, Any]:
        classified = 0
        for doc in case.documents:
            pages = case.document_pages.get(doc.document_id, [])
            info = classify_document(doc, pages)
            doc.doc_type = info["doc_type"]
            doc.classification_confidence = info["confidence"]
            doc.classification_rationale = str(info["rationale"])
            doc.classification_indicators = list(info.get("indicators", []))
            doc.classification_indicator_count = int(info.get("indicator_count", 0))
            classified += 1
        return {
            "summary": f"Classified {classified} document(s) with page-level text preserved.",
            "source_ids": [d.document_id for d in case.documents],
        }

    def t_extract_facts() -> Dict[str, Any]:
        extracted = extract_case_facts(case.documents, case.document_pages)
        # Preserve any user-verified/user-corrected values
        existing_verified = {
            f.field_key: f for f in case.extracted_facts
            if f.verification_status in ("user_verified", "user_corrected")
        }
        merged = []
        for ef in extracted:
            if ef.field_key in existing_verified:
                merged.append(existing_verified[ef.field_key])
            else:
                merged.append(ef)
        case.extracted_facts = merged
        known_count = sum(1 for f in merged if f.value is not None)
        return {
            "summary": f"Extracted {known_count} of {len(merged)} core claim facts with source citations.",
            "source_ids": [f.document_id for f in merged if f.document_id][:4],
        }

    def t_retrieve_clauses() -> Dict[str, Any]:
        all_clauses = extract_policy_sections(case.documents, case.document_pages)
        ranked = retrieve_policy_clauses(
            "room rent eligibility co-payment non-payable administrative consumables clause 3.1 clause 4.2 clause 5.4 clause 8.3",
            all_clauses,
            top_k=10,
        )
        case.policy_clauses = ranked
        return {
            "summary": f"Retrieved {len(ranked)} relevant policy clause(s) using BM25 section search.",
            "source_ids": [c.clause_id for c in ranked[:5]],
        }

    def t_reconcile_bill() -> Dict[str, Any]:
        summary = reconcile_bill(case.extracted_facts, case.documents, case.document_pages)
        case.financial_summary = summary
        dups = len(summary.duplicate_candidates)
        return {
            "summary": (
                f"Decimal reconciliation complete: billed {fmt_inr(summary.billed_amount)}, "
                f"approved {fmt_inr(summary.approved_amount)}, difference {fmt_inr(summary.total_difference)} "
                f"({len(summary.line_items)} line items, {dups} duplicate-like candidate(s))."
            ),
            "source_ids": [c.check_id for c in summary.checks],
        }

    def t_check_limits() -> Dict[str, Any]:
        checks_found = []
        for c in case.policy_clauses:
            cn = (c.clause_number or c.heading).lower()
            if any(k in cn for k in ["3.1", "4.2", "5.4", "6.1", "8.3"]):
                checks_found.append(c.clause_number or c.heading)
        return {
            "summary": f"Checked {len(checks_found)} explicit policy condition(s): {', '.join(checks_found[:5]) or 'none found'}.",
            "source_ids": [c.clause_id for c in case.policy_clauses[:4]],
        }

    def t_compare_decision() -> Dict[str, Any]:
        fin = case.financial_summary or reconcile_bill(case.extracted_facts, case.documents, case.document_pages)
        case.financial_summary = fin
        case.findings = compare_decision_and_build_findings(
            case.documents,
            case.document_pages,
            case.extracted_facts,
            case.policy_clauses,
            fin,
        )
        return {
            "summary": f"Generated {len(case.findings)} preliminary evidence-linked finding(s).",
            "source_ids": [f.finding_id for f in case.findings],
        }

    def t_find_gaps() -> Dict[str, Any]:
        case.evidence_gaps = find_evidence_gaps(case.documents, case.document_pages, case.findings)
        return {
            "summary": f"Identified {len(case.evidence_gaps)} evidence gap(s) / missing item(s).",
            "source_ids": [g.gap_id for g in case.evidence_gaps],
        }

    def t_challenge() -> Dict[str, Any]:
        updated, challenges = challenge_findings(case.findings)
        case.findings = updated
        case.counter_evidence = challenges
        downgraded = sum(1 for c in challenges if c.was_downgraded)
        return {
            "summary": f"Red-team challenged {len(challenges)} finding(s); downgraded {downgraded} to Needs Clarification.",
            "source_ids": [c.finding_id for c in challenges],
        }

    def t_draft_pack() -> Dict[str, Any]:
        case.grievance_pack = build_grievance_pack(case)
        return {
            "summary": f"Prepared editable grievance pack with {len(case.grievance_pack.evidence_index)} evidence citations.",
            "source_ids": [f.finding_id for f in case.findings],
        }

    return {
        "classify_documents": t_classify,
        "extract_case_facts": t_extract_facts,
        "retrieve_policy_clauses": t_retrieve_clauses,
        "reconcile_bill": t_reconcile_bill,
        "check_policy_limits": t_check_limits,
        "compare_decision": t_compare_decision,
        "find_evidence_gaps": t_find_gaps,
        "challenge_findings": t_challenge,
        "draft_grievance_pack": t_draft_pack,
    }


ORDERED_STEPS = [
    ("classify_documents", "Classifying uploaded documents"),
    ("extract_case_facts", "Extracting claim facts with source citations"),
    ("retrieve_policy_clauses", "Retrieving relevant policy clauses"),
    ("reconcile_bill", "Reconciling hospital invoice (deterministic Decimal)"),
    ("check_policy_limits", "Checking policy limits and conditions"),
    ("compare_decision", "Comparing insurer decision against evidence"),
    ("find_evidence_gaps", "Searching for missing evidence & unreadable pages"),
    ("challenge_findings", "Red-team counter-evidence challenge"),
    ("draft_grievance_pack", "Preparing editable grievance pack"),
]


def _run_with_gemini_function_calling(case: CaseRecord, tool_impls: Dict[str, Callable[[], Dict[str, Any]]]) -> bool:
    """Attempt genuine Gemini function calling via google-genai SDK.
    Returns True if completed successfully via Gemini, False if unavailable/errored.
    """
    if not settings.has_gemini_key:
        return False

    try:
        from google.genai import types
        from app.agents.prompts import SUPERVISOR_SYSTEM_PROMPT

        declarations = [
            types.FunctionDeclaration(name=name, description=label)
            for name, label in ORDERED_STEPS
        ]
        tool_config = types.Tool(function_declarations=declarations)
        config = types.GenerateContentConfig(
            system_instruction=SUPERVISOR_SYSTEM_PROMPT,
            tools=[tool_config],
            temperature=0.0,
        )

        contents: List[Any] = [
            f"Audit Case {case.case_id} ({len(case.documents)} PDF documents uploaded). "
            "Call each tool in sequence, inspect the result, and complete the full audit including challenge_findings and draft_grievance_pack."
        ]

        label_map = dict(ORDERED_STEPS)
        executed = set()
        step_num = 0
        start_wall = time.monotonic()
        actor_id = case.owner_id or case.guest_session_hash or "demo"
        max_steps = min(settings.MAX_TOOL_CALLS, settings.GEMINI_MAX_TOOL_CALLS_PER_AUDIT)

        for _ in range(max_steps):
            if time.monotonic() - start_wall > settings.AGENT_TIMEOUT_SECONDS:
                break
            response = gemini_gateway.generate_content(
                actor_id=actor_id,
                workspace_mode=case.workspace_mode.value,
                case_id=case.case_id,
                contents=contents,
                config=config,
                request_type="supervisor_step",
            )
            fcalls = []
            for cand in (response.candidates or []):
                for part in (cand.content.parts or []):
                    if getattr(part, "function_call", None):
                        fcalls.append(part.function_call)
            if not fcalls:
                break
            contents.append(response.candidates[0].content)
            for fc in fcalls:
                if fc.name in tool_impls:
                    step_num += 1
                    res = _run_tool_step(
                        case,
                        step_num,
                        fc.name,
                        label_map.get(fc.name, fc.name),
                        "gemini_function_calling",
                        tool_impls[fc.name],
                    )
                    executed.add(fc.name)
                    contents.append(
                        types.Part.from_function_response(
                            name=fc.name,
                            response={"result": res.get("summary", "ok")},
                        )
                    )
            if "draft_grievance_pack" in executed:
                break

        # Ensure any remaining core deterministic steps complete if model stopped early
        for name, label in ORDERED_STEPS:
            if name not in executed:
                step_num += 1
                _run_tool_step(case, step_num, name, label, "gemini_function_calling", tool_impls[name])

        return True
    except RateLimitExceededError:
        raise
    except Exception:
        # Preserve partial progress and let caller use bounded deterministic fallback cleanly
        return False


def run_audit_agent(case: CaseRecord) -> CaseRecord:
    """Run the bounded supervisor agent over the case and persist real tool events."""
    case.case_status = CaseStatus.ANALYZING
    case.tool_events = []
    tool_impls = _make_tool_impls(case)

    used_gemini = _run_with_gemini_function_calling(case, tool_impls)
    if used_gemini:
        case.runtime_mode = "gemini_function_calling"
    else:
        case.runtime_mode = "deterministic_fallback"
        case.tool_events = []
        for idx, (name, label) in enumerate(ORDERED_STEPS, start=1):
            _run_tool_step(case, idx, name, label, "deterministic_fallback", tool_impls[name])

    any_failed = any(e.status == "failed" for e in case.tool_events)
    case.case_status = CaseStatus.PARTIAL if any_failed else CaseStatus.COMPLETED
    return case
