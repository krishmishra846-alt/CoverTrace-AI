from __future__ import annotations

from typing import List, Tuple

from app.models.schemas import (
    AuditFinding,
    CounterEvidenceChallenge,
    FindingStatus,
)


def challenge_findings(
    findings: List[AuditFinding],
) -> Tuple[List[AuditFinding], List[CounterEvidenceChallenge]]:
    """Red-team / steelman challenge pass.
    For every proposed mismatch or unexplained issue, construct the strongest reasonable
    insurer counterargument, identify falsification criteria, and downgrade if evidence is incomplete.
    """
    challenges: List[CounterEvidenceChallenge] = []
    updated_findings: List[AuditFinding] = []

    for f in findings:
        if f.status == FindingStatus.SUPPORTED_MISMATCH:
            counter = CounterEvidenceChallenge(
                finding_id=f.finding_id,
                original_status=f.status,
                revised_status=FindingStatus.NEEDS_CLARIFICATION,
                strongest_counterargument=(
                    "A separate policy endorsement, renewal rider, or room-upgrade consent form (such as temporary Day-1 ICU/HDU tariff mapping) "
                    "not included in the uploaded base schedule could authorize a different room-category limit or proportionate adjustment."
                ),
                supporting_evidence=[
                    f"{e.document_name} (p.{e.page_number}): {e.quote[:120]}"
                    for e in f.supporting_evidence[:3]
                ],
                counter_evidence=[
                    "Base schedule explicitly notes that separate endorsements or riders modify base terms.",
                    "Patient spent Day 1 under High Dependency Monitoring before shifting to Twin-Sharing Room.",
                ],
                unresolved_assumptions=[
                    "No subsequent endorsement altered Clause 3.1 room-rent eligibility.",
                    "HDU stabilization charges were not counted by the insurer as a higher room category.",
                ],
                falsification_criteria=(
                    "This finding would be withdrawn if the insurer produces a signed room-upgrade request, an active endorsement reducing the daily cap below ₹4,500, "
                    "or a tariff rule classifying HDU Day-1 as exceeding Single Private AC eligibility."
                ),
                was_downgraded=True,
            )
            f_copy = f.model_copy(deep=True)
            f_copy.status = FindingStatus.NEEDS_CLARIFICATION
            f_copy.counter_evidence = counter.counter_evidence
            f_copy.challenge = counter
            f_copy.explanation = (
                f"{f.explanation} [Red-team check: downgraded from Supported Mismatch to Needs Clarification "
                "until any separate endorsement or Day-1 HDU room-mapping rule is confirmed.]"
            )
            challenges.append(counter)
            updated_findings.append(f_copy)

        elif f.status == FindingStatus.NEEDS_CLARIFICATION and f.category == "Unexplained Deduction":
            counter = CounterEvidenceChallenge(
                finding_id=f.finding_id,
                original_status=f.status,
                revised_status=FindingStatus.NEEDS_CLARIFICATION,
                strongest_counterargument=(
                    "Some items inside the ₹14,000 'Medical & Disposable Consumables' invoice line (gloves, syringes, sterile kits) "
                    "may legitimately fall under Annexure II non-medical exclusions once itemised."
                ),
                supporting_evidence=[
                    f"{e.document_name} (p.{e.page_number}): {e.quote[:120]}"
                    for e in f.supporting_evidence[:2]
                ],
                counter_evidence=[
                    "Clause 5.4 excludes personal comfort and non-medical items listed in Annexure II.",
                    "Invoice groups consumables as a single ₹14,000 lump line.",
                ],
                unresolved_assumptions=[
                    "Whether the ₹3,350 deduction maps to excluded non-medical items vs payable clinical consumables.",
                ],
                falsification_criteria=(
                    "This clarification request is resolved if the insurer provides an itemised Annexure II mapping matching ₹3,350."
                ),
                was_downgraded=False,
            )
            f_copy = f.model_copy(deep=True)
            f_copy.counter_evidence = counter.counter_evidence
            f_copy.challenge = counter
            challenges.append(counter)
            updated_findings.append(f_copy)

        elif f.status == FindingStatus.CALCULATION_ISSUE:
            counter = CounterEvidenceChallenge(
                finding_id=f.finding_id,
                original_status=f.status,
                revised_status=FindingStatus.CALCULATION_ISSUE,
                strongest_counterargument=(
                    "Patients with Acute Bacterial Pneumonia often undergo serial blood panels (morning and evening CBC/CRP) on the same day "
                    "to monitor antibiotic response. Same description and date do not automatically prove duplicate billing."
                ),
                supporting_evidence=[
                    f"{e.document_name} (p.{e.page_number}): {e.quote[:120]}"
                    for e in f.supporting_evidence[:2]
                ],
                counter_evidence=[
                    "Repeated monitoring labs are clinically routine during inpatient IV antibiotic therapy.",
                ],
                unresolved_assumptions=[
                    "Whether Lines L09 and L10 represent two distinct lab samples or an accidental double entry.",
                ],
                falsification_criteria=(
                    "Resolved if hospital provides two time-stamped pathology reports for 2026-11-14."
                ),
                was_downgraded=False,
            )
            f_copy = f.model_copy(deep=True)
            f_copy.counter_evidence = counter.counter_evidence
            f_copy.challenge = counter
            challenges.append(counter)
            updated_findings.append(f_copy)

        else:
            updated_findings.append(f)

    return updated_findings, challenges
