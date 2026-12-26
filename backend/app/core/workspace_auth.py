from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, Request, Response, status

from app.core.config import settings
from app.models.schemas import CaseRecord, WorkspaceMode

GUEST_COOKIE_NAME = "covertrace_guest_session"
GUEST_RETENTION_HOURS = 24


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def issue_guest_session_cookie(response: Response) -> str:
    """Create a cryptographically random guest session identifier stored in an HttpOnly cookie.
    Returns the SHA-256 hash stored server-side on guest cases.
    """
    raw_token = secrets.token_urlsafe(32)
    is_prod = settings.APP_ENV == "production"
    response.set_cookie(
        key=GUEST_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        secure=is_prod,
        samesite="lax",
        max_age=GUEST_RETENTION_HOURS * 3600,
        path="/",
    )
    return hash_token(raw_token)


def get_guest_session_hash(request: Request) -> Optional[str]:
    """Read ONLY the server-managed HttpOnly cookie — never trust client-supplied body/header IDs."""
    raw = request.cookies.get(GUEST_COOKIE_NAME)
    if not raw or len(raw) < 16:
        return None
    return hash_token(raw)


def get_authenticated_user_id(request: Request) -> Optional[str]:
    """Extract verified user identity from Authorization header when present.
    When Supabase is configured, validates against Supabase Auth /auth/v1/user.
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header[7:].strip()
    if not token:
        return None

    # Local dev / test-safe explicit dev header format when Supabase URL is not yet connected
    if settings.SUPABASE_URL and settings.SUPABASE_PUBLISHABLE_KEY:
        try:
            import httpx
            with httpx.Client(timeout=4.0) as client:
                r = client.get(
                    f"{settings.SUPABASE_URL}/auth/v1/user",
                    headers={
                        "apikey": settings.SUPABASE_PUBLISHABLE_KEY,
                        "Authorization": f"Bearer {token}",
                    },
                )
                if r.status_code == 200:
                    data = r.json()
                    uid = data.get("id")
                    if uid:
                        return str(uid)
        except Exception:
            return None
        return None

    # When Supabase URL is not yet configured, reject fake unverified bearer tokens in production
    if settings.APP_ENV == "production":
        return None

    # In local development only, accept deterministic test user tokens formatted as "dev-user:<id>"
    if token.startswith("dev-user:") and len(token) > 10:
        return token
    return None


def compute_expiry_iso(retention_policy: str) -> Optional[str]:
    now = datetime.now(timezone.utc)
    if retention_policy == "24h":
        return (now + timedelta(hours=24)).isoformat()
    if retention_policy == "7d":
        return (now + timedelta(days=7)).isoformat()
    return None


def authorize_case_access(
    case: CaseRecord,
    request: Request,
    *,
    allow_demo_write: bool = True,
) -> None:
    """Strict server-side workspace isolation guard.
    - Demo cases: accessible without login; never mixed with Real/Guest.
    - Guest cases: require matching HttpOnly guest session cookie (blocks cross-guest IDOR).
    - Real cases: require matching authenticated owner_id (blocks cross-user & guest/demo IDOR).
    """
    if case.workspace_mode == WorkspaceMode.DEMO:
        if not allow_demo_write:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Demo workspace cases cannot be modified from this endpoint.",
            )
        return

    if case.workspace_mode == WorkspaceMode.GUEST:
        guest_hash = get_guest_session_hash(request)
        if not guest_hash or guest_hash != case.guest_session_hash:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: guest session does not own this temporary case.",
            )
        # Check expiry
        if case.expires_at:
            try:
                exp = datetime.fromisoformat(case.expires_at.replace("Z", "+00:00"))
                if datetime.now(timezone.utc) > exp:
                    raise HTTPException(
                        status_code=status.HTTP_410_GONE,
                        detail="This temporary guest case has expired according to the retention policy.",
                    )
            except HTTPException:
                raise
            except Exception:
                pass
        return

    # WorkspaceMode.REAL — strict owner check
    uid = get_authenticated_user_id(request)
    if not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required to access a Real Workspace case.",
        )
    if case.owner_id and case.owner_id != uid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: you do not have permission to view this private case.",
        )
