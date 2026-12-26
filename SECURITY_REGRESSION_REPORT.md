# CoverTrace AI — Security Regression Report

Verified via `backend\.venv\Scripts\pytest.exe backend\tests -v` (`17 passed, 1 warning`) and headless Chrome route checks:

1. **Mandatory TOTP MFA (`AAL2`) & Email Verification:**
   - `test_real_workspace_rejects_aal1_and_unverified_email` **PASSED**: `aal1` tokens receive `403 MFA_REQUIRED`; unverified email tokens receive `403 EMAIL_VERIFICATION_REQUIRED`; valid `aal2` owner succeeds.
   - Browser check on `/app` without session redirected cleanly to `/auth/login`.
2. **Workspace Isolation & Anti-IDOR:**
   - `test_demo_workspace_is_accessible_without_login` **PASSED**.
   - `test_guest_session_isolation_blocks_cross_guest_idor` **PASSED**.
   - `test_real_workspace_requires_auth_and_blocks_cross_user_idor` **PASSED**.
   - `test_guest_expiry_cleanup_and_consent_gated_migration` **PASSED**.
3. **Gemini Security Gateway & Rate Limiter:**
   - `test_rate_limiter_enforces_per_user_and_global_limits_and_returns_429` **PASSED**.
   - `test_token_budget_reservation_and_settlement` **PASSED**.
   - `test_concurrency_lease_prevents_duplicate_case_runs` **PASSED**.
   - `test_circuit_breaker_opens_on_provider_429_and_never_exposes_key` **PASSED**.
   - Adjusted default per-minute RPM limits in `backend/app/core/config.py` (`GEMINI_DEMO_RPM_LIMIT=20`, `GEMINI_USER_RPM_LIMIT=20`, `GEMINI_GUEST_RPM_LIMIT=15`) so a 9-tool audit does not self-throttle mid-run.
