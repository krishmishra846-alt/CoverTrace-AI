# CoverTrace AI — Database & Persistence Architecture Audit

## 1. Verified Data Architecture
- **Production Auth & Persistence:** Supabase PostgreSQL (`supabase_configured: true` on live Render `/ready`) with Row Level Security (RLS) migrations in `supabase/migrations/`:
  - `001_initial_schema.sql` — core case, document, finding, event, people, and communication tables.
  - `002_workspace_isolation_and_rls.sql` — workspace separation (`demo`, `guest`, `real`) and user ownership policies.
  - `003_mfa_aal2_and_gemini_gateway.sql` — mandatory `aal2` MFA enforcement policies and Gemini usage/rate-limit audit tables.
- **Demo / Local Store:** Isolated backend storage (`backend/data/` ignored in `.gitignore`) provides repeatable synthetic `CT-2048` execution and isolated pytest runs without touching real user records.

## 2. Ownership, Isolation & Integrity Verification
- Verified via `tests/test_workspace_isolation.py` and `tests/test_security_mfa_and_ratelimit.py` (`17/17` pytest passing):
  - `test_demo_workspace_is_accessible_without_login` — PASS
  - `test_guest_session_isolation_blocks_cross_guest_idor` — PASS
  - `test_real_workspace_requires_auth_and_blocks_cross_user_idor` — PASS
  - `test_real_workspace_rejects_aal1_and_unverified_email` — PASS
  - `test_guest_expiry_cleanup_and_consent_gated_migration` — PASS
- Live Supabase Auth + TOTP MFA E2E was previously verified against the live Supabase project (`4ca6113`) with a disposable user (all 12 checks passed, user deleted). No destructive migrations or production database modifications were performed during this audit.
