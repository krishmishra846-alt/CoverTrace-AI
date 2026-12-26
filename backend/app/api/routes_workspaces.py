from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query, Request, Response, status

from app.core.storage import case_store
from app.core.workspace_auth import (
    GUEST_RETENTION_HOURS,
    authorize_case_access,
    get_authenticated_user_id,
    get_guest_session_hash,
    issue_guest_session_cookie,
)
from app.models.schemas import (
    CaseRecord,
    MigrateGuestCaseRequest,
    RetentionPolicy,
    WorkspaceMode,
    utc_now_iso,
)

router = APIRouter(prefix="/api", tags=["workspaces"])


@router.post("/guest/session")
def create_guest_session(request: Request, response: Response):
    """Initialize a temporary Guest Workspace session using an HttpOnly SameSite cookie."""
    existing_hash = get_guest_session_hash(request)
    if not existing_hash:
        issue_guest_session_cookie(response)
    return {
        "workspace_mode": "guest",
        "retention_hours": GUEST_RETENTION_HOURS,
        "notice": (
            f"Guest Workspace stores uploaded documents temporarily for up to {GUEST_RETENTION_HOURS} hours "
            "and automatically purges expired records. Create a Real Workspace account for persistent storage."
        ),
    }


@router.post("/guest/cleanup")
def purge_expired_guest_cases():
    """Idempotently purge expired temporary guest cases and their stored PDFs."""
    now = datetime.now(timezone.utc)
    purged_ids: List[str] = []
    for case in list(case_store.list_all()):
        if case.workspace_mode == WorkspaceMode.GUEST and case.expires_at:
            try:
                exp = datetime.fromisoformat(case.expires_at.replace("Z", "+00:00"))
                if now > exp:
                    case_store.delete(case.case_id)
                    purged_ids.append(case.case_id)
            except Exception:
                continue
    return {"purged_count": len(purged_ids), "purged_case_ids": purged_ids}


@router.post("/cases/{case_id}/migrate-to-account", response_model=CaseRecord)
def migrate_guest_case_to_account(
    case_id: str,
    payload: MigrateGuestCaseRequest,
    request: Request,
):
    """Explicit consent-gated migration from a Guest session into an authenticated Real Workspace."""
    if not payload.confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit user confirmation is required before moving a guest case into an account.",
        )
    case = case_store.get(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")
    if case.workspace_mode != WorkspaceMode.GUEST:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only temporary guest cases can be migrated to a Real Workspace account.",
        )
    guest_hash = get_guest_session_hash(request)
    if not guest_hash or guest_hash != case.guest_session_hash:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: current guest session does not own this case.",
        )
    uid = get_authenticated_user_id(request)
    if not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please sign in to a verified Real Workspace account before migrating.",
        )

    case.workspace_mode = WorkspaceMode.REAL
    case.owner_id = uid
    case.guest_session_hash = None
    case.retention_policy = RetentionPolicy.MANUAL
    case.expires_at = None
    return case_store.save(case)


@router.post("/cases/{case_id}/archive", response_model=CaseRecord)
def archive_case(case_id: str, request: Request):
    case = case_store.get(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")
    authorize_case_access(case, request, allow_demo_write=False)
    case.archived_at = utc_now_iso()
    return case_store.save(case)


@router.post("/cases/{case_id}/restore", response_model=CaseRecord)
def restore_case(case_id: str, request: Request):
    case = case_store.get(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")
    authorize_case_access(case, request, allow_demo_write=False)
    case.archived_at = None
    return case_store.save(case)


@router.get("/cases/{case_id}/export.json")
def export_audit_json(case_id: str, request: Request):
    case = case_store.get(case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")
    authorize_case_access(case, request)
    # Strip internal guest session hash before export
    data = case.model_dump(mode="json")
    data.pop("guest_session_hash", None)
    return data


@router.get("/search")
def search_cases(
    request: Request,
    q: str = Query(default="", max_length=120),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    mode: Optional[str] = Query(default=None),
):
    """Ownership-scoped search across the caller's authorized cases & findings only."""
    uid = get_authenticated_user_id(request)
    guest_hash = get_guest_session_hash(request)
    q_l = q.strip().lower()

    results: List[Dict[str, Any]] = []
    for c in case_store.list_all():
        # Strict cross-tenant & cross-workspace filtering
        if c.workspace_mode == WorkspaceMode.DEMO:
            if mode != "demo":
                continue
        elif c.workspace_mode == WorkspaceMode.GUEST:
            if not guest_hash or c.guest_session_hash != guest_hash:
                continue
        elif c.workspace_mode == WorkspaceMode.REAL:
            if not uid or c.owner_id != uid:
                continue

        if mode and c.workspace_mode.value != mode:
            continue

        haystack = " ".join([
            c.case_id,
            c.title,
            c.insurer_name or "",
            c.hospital_name or "",
            c.claim_reference or "",
            " ".join(d.filename for d in c.documents),
            " ".join(f.title + " " + f.category for f in c.findings),
        ]).lower()

        if q_l and q_l not in haystack:
            continue
        if status_filter:
            if not any(f.status.value == status_filter for f in c.findings):
                continue

        results.append({
            "case_id": c.case_id,
            "title": c.title,
            "workspace_mode": c.workspace_mode.value,
            "insurer_name": c.insurer_name,
            "claim_reference": c.claim_reference,
            "document_count": len(c.documents),
            "finding_count": len(c.findings),
            "archived_at": c.archived_at,
        })
    return {"query": q, "count": len(results), "results": results}
