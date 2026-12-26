# CoverTrace AI — Complete Architecture Audit

**Date:** `2026-12-26`  
**Repository:** `https://github.com/krishmishra846-alt/CoverTrace-AI`  
**Production Frontend (Vercel):** `https://covertrace-ai.vercel.app`  
**Production Backend (Render):** `https://covertrace-ai-backend.onrender.com`

---

## 1. Frontend Architecture (`frontend/`)
- **Framework:** Next.js `15.5.31` (App Router), React, TypeScript, Tailwind CSS, Framer Motion, Three.js scenes, Lucide icons.
- **Routing:** 20 App Router routes across public (`/` , `/how-it-works`), auth (`/auth/login`, `/auth/sign-up`, `/auth/verify-email`, `/auth/setup-mfa`, `/auth/mfa-challenge`), Demo (`/demo`), Guest (`/guest`), Real Workspace (`/app`, `/app/settings`, `/app/settings/security`), and Case Workspace (`/workspace`, `/workspace/new`, `/workspace/[caseId]/*`).
- **Multilingual Engine (`frontend/src/lib/i18n.tsx`):** Full English (`en`), Hindi (`hi`), and Marathi (`mr`) UI localization, including the newly added 1–1.5 min audit duration disclaimer above `Run audit agent` / `Re-run audit`.
- **Supabase Client:** Supports both `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, with real `supabase.auth.signOut()` and TOTP MFA enrollment/challenge flows.

## 2. Backend Architecture (`backend/`)
- **Framework:** FastAPI + Python `3.11` + Pydantic v2 + PyJWT (`PyJWT[crypto]>=2.9.0`) + PyMuPDF (`fitz`) + ReportLab.
- **API Surface:** 35 verified OpenAPI operations covering `/health`, `/ready`, `/api/sample/*`, `/api/guest/*`, `/api/cases/*`, `/api/assistant/*`, and `/api/search`.
- **Workspace Isolation (`backend/app/core/workspace_auth.py`):**
  - **Demo Workspace:** Public synthetic case `CT-2048`, isolated from real accounts.
  - **Guest Workspace:** Server-generated HttpOnly, SameSite (`None` in prod / `Lax` in dev) cookie session with expiry cleanup and explicit consent-gated migration.
  - **Real Workspace:** Supabase JWT + email verification + mandatory TOTP MFA (`aal2`) enforced server-side.
- **AI Agent & Gemini Security Gateway:**
  - Model: `gemini-3.5-flash-lite` (`runtime_mode: "gemini_function_calling"`).
  - Bounded 9-tool supervisor workflow with allowlisted tools, deterministic Python `Decimal` arithmetic, BM25 policy clause retrieval, red-team counter-evidence checks, per-user/global RPM rate limiting, token budgets, concurrency leases, and circuit breaker protection.

## 3. Database & Persistence (`supabase/migrations/`)
- **Supabase PostgreSQL + RLS:** Migrations `001`, `002`, `003` define `cases`, `case_documents`, `audit_findings`, `audit_events`, `people`, `communication_drafts`, `profiles`, `gemini_usage_logs`, and `aal2` Row Level Security policies.
- **Local/Fallback Store:** Supports local SQLite/JSON persistence for isolated demo/test execution alongside Supabase persistence when `SUPABASE_URL` is configured (`supabase_configured: true` on Render).

## 4. Identified Technical Debt
- `PyMuPDF` emits a non-blocking `FutureWarning` for `import fitz` (future migration to `import pymupdf`).
- Next.js `15.5.31` bundles transitive `postcss <=8.5.22` (build-time only; upgrading requires breaking major bump to Next.js `16.x`).
- Text-layer PDF extraction only (no OCR engine for scanned-image PDFs; documented honestly).
