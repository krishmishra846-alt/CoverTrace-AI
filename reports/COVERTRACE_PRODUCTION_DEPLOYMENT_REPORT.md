# CoverTrace AI — Production Deployment Report

**Date:** 2026-12-26  
**Deployment Verdict:** **PARTIALLY DEPLOYED**

---

## A. Executive Summary
- **Outcome:** GitHub `main` push and **Vercel Production** frontend deployment (`https://covertrace-ai.vercel.app`) succeeded and are live from commit `259ad3073b8099c7fd00769b11588be38cedb246`.
- **Render Backend Blocker:** Creating/deploying `covertrace-ai-backend` via the Render REST API (`POST https://api.render.com/v1/services`) returned `HTTP 403`: `"Your API key lacks required permissions. This endpoint requires at least the following scopes: services.read_write."`
- **Action Required to Complete Full Stack:** Create the `covertrace-ai-backend` web service in the Render Dashboard from `render.yaml` (or provide a Render API key with `services.read_write` scope) and set `GEMINI_API_KEY`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY`.

---

## B. GitHub
- **Repository URL:** `https://github.com/krishmishra846-alt/CoverTrace-AI.git`
- **Branch Pushed:** `main` (tracking `origin/main`)
- **Commit SHA:** `259ad3073b8099c7fd00769b11588be38cedb246`
- **Commit Message:** `chore: prepare CoverTrace for production deployment` (followed by non-destructive merge of `origin/main` `LICENSE`)
- **Push Result:** Confirmed (`2b279bd..259ad30 main -> main`)
- **Secret Audit:** `.env` and `.env.local` are gitignored and untracked; 0 secret hits across all source, config, workflow, and doc files.

---

## C. Render Backend
- **Configured Blueprint (`render.yaml`):** `covertrace-ai-backend` (`runtime: python`, `rootDir: backend`, `buildCommand: pip install -r requirements.txt`, `startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT`, `healthCheckPath: /health`)
- **Target Production URL:** `https://covertrace-ai-backend.onrender.com`
- **Deployment Status:** **BLOCKED** (`403` — Render API key lacks `services.read_write` scope).
- **Required Backend Environment Variables (names only):**
  - `APP_ENV=production` (Required)
  - `GEMINI_MODEL=gemini-3.5-flash-lite` (Required)
  - `GEMINI_API_KEY` (Required, secret)
  - `CORS_ORIGINS=https://covertrace-ai.vercel.app,http://localhost:3000` (Required)
  - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (Required for Real Workspace Supabase Auth/RLS)
  - `MAX_UPLOAD_MB=20`, `MAX_PDF_PAGES=60` (Optional/configured)

---

## D. Vercel Frontend
- **Project Name:** `covertrace-ai` (`prj_NIiSS2hAobo7yPz7KzEBeR05A5uT`, team `quanta23`)
- **Production URL:** `https://covertrace-ai.vercel.app`
- **Deployment ID:** `dpl_E3gRuGkEiQk8JSmci8ANgZ7XxwrZ`
- **Commit Deployed:** `259ad3073b8099c7fd00769b11588be38cedb246` (`main`)
- **Build & Deployment Status:** `READY` (`target: production`, `aliasError: null`)
- **Configured Vercel Environment Variables (names only):**
  - `NEXT_PUBLIC_API_URL` (`https://covertrace-ai-backend.onrender.com`, `production` + `preview`, `plain`) — Configured.
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Not yet configured (needed for live Supabase Auth/MFA).

---

## E. Frontend/Backend Integration & CORS
- `frontend/src/lib/api.ts` uses `NEXT_PUBLIC_API_URL` (`https://covertrace-ai-backend.onrender.com` in Vercel production) with `credentials: "include"`.
- `backend/app/core/workspace_auth.py` was updated so `issue_guest_session_cookie` sets `samesite="none"` and `secure=True` when `APP_ENV == "production"` for cross-origin HTTPS Guest cookies.
- Live frontend-to-backend connectivity & CORS verification against `https://covertrace-ai-backend.onrender.com` remain **BLOCKED** until the Render service is created.

---

## F. Production Security
- **Secrets Audit:** No server secrets in client bundles or Git.
- **Backend Tests (`pytest`):** `17 passed, 1 warning` prior to push (including AAL2 MFA enforcement, rate limiting, and cross-user IDOR blocking).
- **Supabase Auth / MFA:** Live Supabase Auth remains **BLOCKED** until `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured on Render and Vercel.

---

## G. Browser Verification (`https://covertrace-ai.vercel.app`)
- Tested in headless Google Chrome (`1440×900`):
  - `/` (`200`, WebGL `<canvas>` rendered, Marathi switch `mrOk: true`)
  - `/how-it-works` (`200`, WebGL `<canvas>` rendered, Marathi switch `mrOk: true`)
  - `/demo` (`200`), `/guest` (`200`), `/auth/login` (`200`, WebGL `<canvas>`), `/auth/sign-up` (`200`, WebGL `<canvas>`), `/app` (redirected to `/auth/login` `200`).
  - `pageErrorsCount: 0`; `consoleErrorsCount: 4` (API calls to `https://covertrace-ai-backend.onrender.com` failing until Render backend is deployed).

---

## H. Issues & Corrections
1. **Cross-Origin Guest Cookie in Production:** Fixed `samesite="lax"` -> `samesite="none" if is_prod else "lax"` in `backend/app/core/workspace_auth.py` so Guest session cookies work between `*.vercel.app` and `*.onrender.com`. Verified via `17 passed` `pytest`.

---

## I. Remaining Limitations
1. **Render Backend Creation (`403 services.read_write`):** Deploy `render.yaml` (`covertrace-ai-backend`) via Render Dashboard Blueprint or an API key with `services.read_write` scope.
2. **Live Supabase Auth/MFA:** Configure `SUPABASE_URL` (Render) and `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Vercel), then redeploy.
