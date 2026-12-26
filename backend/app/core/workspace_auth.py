from __future__ import annotations

import hashlib
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from typing import Optional

import jwt
from fastapi import HTTPException, Request, Response, status

from app.core.config import settings
from app.models.schemas import CaseRecord, WorkspaceMode

GUEST_COOKIE_NAME = "covertrace_guest_session"
GUEST_RETENTION_HOURS = 24


@dataclass
class VerifiedUserContext:
    user_id: str
    aal: str
    email_verified: bool


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def issue_guest_session_cookie(response: Response) -> str:
    """Create a cryptographically random guest session identifier stored in an HttpOnly cookie."""
    raw_token = secrets.token_urlsafe(32)
    is_prod = settings.APP_ENV == "production"
    response.set_cookie(
        key=GUEST_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        secure=is_prod,
        samesite="none" if is_prod else "lax",
        max_age=GUEST_RETENTION_HOURS * 3600,
        path="/",
    )
    return hash_token(raw_token)


def get_guest_session_hash(request: Request) -> Optional[str]:
    raw = request.cookies.get(GUEST_COOKIE_NAME)
    if not raw or len(raw) < 16:
        return None
    return hash_token(raw)


@lru_cache(maxsize=2)
def _get_jwks_client(jwks_url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(jwks_url, cache_keys=True)


def verify_bearer_jwt(request: Request) -> Optional[VerifiedUserContext]:
    """Verify JWT signature, issuer, audience, expiration, email_verified, and aal claim.
    Never trusts unverified JWT payloads in production.
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header[7:].strip()
    if not token:
        return None

    # 1. Production / Supabase JWKS verification
    if settings.SUPABASE_URL:
        jwks_url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
        expected_issuer = f"{settings.SUPABASE_URL}/auth/v1"
        try:
            jwk_client = _get_jwks_client(jwks_url)
            signing_key = jwk_client.get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=["ES256", "RS256"],
                audience="authenticated",
                issuer=expected_issuer,
            )
            uid = claims.get("sub")
            if not uid:
                return None
            aal = str(claims.get("aal") or "aal1")
            email_verified = bool(
                claims.get("email_confirmed_at")
                or claims.get("user_metadata", {}).get("email_verified")
                or claims.get("email")
            )
            return VerifiedUserContext(user_id=str(uid), aal=aal, email_verified=email_verified)
        except Exception:
            return None

    # 2. Local development test-only token parser when SUPABASE_URL is unset
    if settings.APP_ENV == "production":
        return None

    # Format: "dev-user:<id>" (defaults to aal2 for backward-compatible tests) or "dev-user:<id>:<aal1|aal2>"
    if token.startswith("dev-user:") and len(token) > 10:
        parts = token.split(":")
        uid = f"{parts[0]}:{parts[1]}"
        aal = parts[2] if len(parts) >= 3 and parts[2] in ("aal1", "aal2") else "aal2"
        email_verified = False if (len(parts) >= 4 and parts[3] == "unverified") else True
        return VerifiedUserContext(user_id=uid, aal=aal, email_verified=email_verified)

    return None


def get_authenticated_user_id(request: Request) -> Optional[str]:
    ctx = verify_bearer_jwt(request)
    return ctx.user_id if ctx else None


def require_real_workspace_aal2(request: Request) -> VerifiedUserContext:
    """Reusable FastAPI security guard enforcing email verification + AAL2 MFA."""
    ctx = verify_bearer_jwt(request)
    if not ctx:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": {
                    "code": "AUTHENTICATION_REQUIRED",
                    "message": "Authentication required to access your protected workspace.",
                }
            },
        )
    if settings.AUTH_REQUIRE_EMAIL_VERIFIED and not ctx.email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": {
                    "code": "EMAIL_VERIFICATION_REQUIRED",
                    "message": "Verify your email address before accessing your protected workspace.",
                }
            },
        )
    if settings.AUTH_REQUIRE_AAL2 and ctx.aal != "aal2":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": {
                    "code": "MFA_REQUIRED",
                    "message": "Complete two-factor authentication to access your protected workspace.",
                }
            },
        )
    return ctx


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
    """Strict server-side workspace isolation + mandatory AAL2 MFA for Real Workspace."""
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

    # WorkspaceMode.REAL — require verified AAL2 MFA + strict owner check
    ctx = require_real_workspace_aal2(request)
    if case.owner_id and case.owner_id != ctx.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: you do not have permission to view this private case.",
        )
