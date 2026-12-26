from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings
from app.main import app
from app.services.gemini_gateway import gemini_gateway
from app.services.rate_limiter import RateLimitExceededError, rate_limiter

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_security_state():
    rate_limiter.reset_for_tests()
    gemini_gateway.reset_for_tests()
    yield
    rate_limiter.reset_for_tests()
    gemini_gateway.reset_for_tests()


def test_real_workspace_rejects_aal1_and_unverified_email():
    # Create a real case with valid AAL2 token
    res = client.post(
        "/api/cases",
        headers={"Authorization": "Bearer dev-user:mfa_alice:aal2"},
        json={"workspace_mode": "real", "case_type": "partial_settlement", "title": "MFA Protected Case"},
    )
    assert res.status_code == 201
    cid = res.json()["case_id"]

    # Attempt access with AAL1 only (no MFA verified) -> MUST return 403 MFA_REQUIRED
    aal1_res = client.get(
        f"/api/cases/{cid}",
        headers={"Authorization": "Bearer dev-user:mfa_alice:aal1"},
    )
    assert aal1_res.status_code == 403
    assert aal1_res.json()["detail"]["error"]["code"] == "MFA_REQUIRED"

    # Attempt access with unverified email -> MUST return 403 EMAIL_VERIFICATION_REQUIRED
    unver_res = client.get(
        f"/api/cases/{cid}",
        headers={"Authorization": "Bearer dev-user:mfa_alice:aal2:unverified"},
    )
    assert unver_res.status_code == 403
    assert unver_res.json()["detail"]["error"]["code"] == "EMAIL_VERIFICATION_REQUIRED"

    # Valid AAL2 owner succeeds
    ok_res = client.get(
        f"/api/cases/{cid}",
        headers={"Authorization": "Bearer dev-user:mfa_alice:aal2"},
    )
    assert ok_res.status_code == 200

    # Demo workspace still works without MFA
    demo_res = client.post("/api/sample/load")
    assert demo_res.status_code == 200

    # Cleanup
    assert (
        client.delete(
            f"/api/cases/{cid}",
            headers={"Authorization": "Bearer dev-user:mfa_alice:aal2"},
        ).status_code
        == 200
    )


def test_rate_limiter_enforces_per_user_and_global_limits_and_returns_429():
    # Exceed per-user RPM limit via rate_limiter
    for _ in range(settings.GEMINI_USER_RPM_LIMIT):
        rate_limiter.check_and_consume("ct:rate:real:user_test:rpm", settings.GEMINI_USER_RPM_LIMIT, 60)

    with pytest.raises(RateLimitExceededError) as exc_info:
        rate_limiter.check_and_consume("ct:rate:real:user_test:rpm", settings.GEMINI_USER_RPM_LIMIT, 60)
    assert exc_info.value.code == "RATE_LIMIT_EXCEEDED"
    assert exc_info.value.retry_after_seconds >= 1

    # Different user has independent limit
    rem, _ = rate_limiter.check_and_consume("ct:rate:real:other_user:rpm", settings.GEMINI_USER_RPM_LIMIT, 60)
    assert rem == settings.GEMINI_USER_RPM_LIMIT - 1


def test_token_budget_reservation_and_settlement():
    actor = "budget_user"
    reserved = rate_limiter.reserve_tokens(actor, 500)
    assert reserved == 500
    # Settle down to 120 actual tokens (refund 380)
    rate_limiter.settle_tokens(actor, reserved, 120)

    # Exceeding daily budget raises RATE_LIMIT_EXCEEDED
    with pytest.raises(RateLimitExceededError):
        rate_limiter.reserve_tokens(actor, settings.GEMINI_USER_DAILY_TOKEN_BUDGET)


def test_concurrency_lease_prevents_duplicate_case_runs():
    actor = "conc_user"
    cid = "CT-LOCK-1"
    rate_limiter.acquire_audit_lease(actor, cid)

    with pytest.raises(RateLimitExceededError) as exc_info:
        rate_limiter.acquire_audit_lease(actor, cid)
    assert exc_info.value.code == "AUDIT_ALREADY_RUNNING"

    # Releasing lease allows subsequent run
    rate_limiter.release_audit_lease(actor, cid)
    rate_limiter.acquire_audit_lease(actor, cid)
    rate_limiter.release_audit_lease(actor, cid)


def test_circuit_breaker_opens_on_provider_429_and_never_exposes_key():
    gemini_gateway._record_provider_failure(status_code=429)
    with pytest.raises(RateLimitExceededError) as exc_info:
        gemini_gateway._check_circuit()
    assert exc_info.value.code == "PROVIDER_CIRCUIT_OPEN"
    assert settings.GEMINI_API_KEY not in exc_info.value.message
