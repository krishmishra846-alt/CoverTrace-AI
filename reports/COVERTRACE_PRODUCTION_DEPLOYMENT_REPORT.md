# CoverTrace AI — Production Deployment Report

**Date:** 2026-12-26  
**Deployment Verdict:** **DEPLOYED WITH KNOWN LIMITATIONS**

---

## A. Executive Summary
- **Outcome:** Both **Render Backend** (`https://covertrace-ai-backend.onrender.com`) and **Vercel Production Frontend** (`https://covertrace-ai.vercel.app`) are **live and verified** on the exact same GitHub `main` commit (`f205b4bea45eeacc2ec4e09f867d2d0970c5efea`).
- **Verified Live Connectivity:** Browser requests from `https://covertrace-ai.vercel.app` to `https://covertrace-ai-backend.onrender.com` succeeded with `0` console errors, `0` page errors, `0` failed requests, valid CORS (`https://covertrace-ai.vercel.app` allowed; `https://evil.example.com` rejected), and Demo case `CT-2048` loading cleanly.
- **Known Limitation:** Live Supabase Auth & TOTP MFA E2E remain **BLOCKED** until `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured in Render and Vercel.

---

## B. GitHub
- **Repository URL:** `https://github.com/krishmishra846-alt/CoverTrace-AI.git`
- **Branch Pushed:** `main` (tracking `origin/main`)
- **Deployed Commit SHA:** `f205b4bea45eeacc2ec4e09f867d2d0970c5efea`
- **Latest Commit Message:** `fix(backend): add PyJWT[crypto] to requirements.txt for Render production`
- **Push Result:** Confirmed (`d13b20c..f205b4b main -> main`)
- **Secret Audit:** `.env` and `.env.local` are gitignored and untracked; `0` secret hits across source/config/doc files.

---

## C. Render Backend
- **Service Name:** `covertrace-ai-backend` (`srv-dcnsj0v40ujc7384cjkg`)
- **Production URL:** `https://covertrace-ai-backend.onrender.com`
- **Live Deploy ID:** `dep-dcnsjrvb9u1s73ea3idg` (`status: live`, commit `f205b4bea45eeacc2ec4e09f867d2d0970c5efea`)
- **Health Check:** `GET /health` -> `200` (`{"status":"ok","service":"CoverTrace AI","version":"1.0.0"}`)
- **Readiness Check:** `GET /ready` -> `200` (`gemini_configured: true`, `gemini_model: "gemini-3.5-flash-lite"`, `sample_pdfs_available: true`, `supabase_configured: false`)
- **Configured Render Environment Variables (names only):**
  - `APP_ENV`, `GEMINI_MODEL`, `GEMINI_API_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CORS_ORIGINS`, `MAX_UPLOAD_MB`, `MAX_PDF_PAGES` (`SUPABASE_URL` not yet configured).

---

## D. Vercel Frontend
- **Project Name:** `covertrace-ai` (`prj_NIiSS2hAobo7yPz7KzEBeR05A5uT`, team `quanta23`)
- **Production URL:** `https://covertrace-ai.vercel.app`
- **Live Deployment ID:** `dpl_5Lj6TL7ewpZKs9YbPC6HAqtZhFhd` (`state: READY`, `target: production`, commit `f205b4bea45eeacc2ec4e09f867d2d0970c5efea`)
- **Configured Vercel Environment Variables (names only):**
  - `NEXT_PUBLIC_API_URL` (`https://covertrace-ai-backend.onrender.com`, `production` + `preview`, `plain`) — Configured.
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Not yet configured.

---

## E. Frontend/Backend Integration & CORS
- **CORS Preflight (`OPTIONS /api/sample/load`):**
  - `Origin: https://covertrace-ai.vercel.app` -> `access-control-allow-origin: https://covertrace-ai.vercel.app` (Allowed)
  - `Origin: https://evil.example.com` -> `null` (Rejected)
- **Demo Workspace (`/demo` on Vercel -> Render):** Loaded `CT-2048` cleanly with `0` failed requests.
- **Guest Workspace (`/guest` on Vercel -> Render):** Loaded cleanly; production cookie uses `samesite="none"` + `secure=True`.
- **Nonexistent Case (`GET /api/cases/NONEXISTENT-9999`):** Returned `404`.

---

## F. Production Security
- No secrets in client bundles or Git.
- `17 passed` in backend `pytest` (including AAL2 MFA enforcement, rate limiting, and cross-user IDOR blocking).
- Live Supabase Auth/MFA remains **BLOCKED** pending `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

---

## G. Browser Verification (`https://covertrace-ai.vercel.app`)
- Tested in headless Google Chrome (`1440×900`):
  - `pageErrorsCount: 0`, `consoleErrorsCount: 0`, `failedRequests: []`
  - `/`, `/how-it-works` (with live WebGL `<canvas>` and Marathi switching), `/demo` (`CT-2048` loaded), `/guest`, `/auth/login`, `/auth/sign-up`, `/app` -> `/auth/login`.

---

## H. Issues & Corrections
1. **Cross-Origin Guest Cookie (`workspace_auth.py`):** Changed `samesite="lax"` to `samesite="none" if is_prod else "lax"` with `secure=is_prod`.
2. **Missing Render Dependency (`backend/requirements.txt`):** Initial Render deploy (`dep-dcnsj1740ujc7384ck8g`) failed with `ModuleNotFoundError: No module named 'jwt'`. Added `PyJWT[crypto]>=2.9.0`, pushed `f205b4b`, and verified `dep-dcnsjrvb9u1s73ea3idg` reached `live`.

---

## I. Remaining Limitations
1. Configure `SUPABASE_URL` (Render) and `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Vercel) and redeploy to enable live Supabase Auth & TOTP MFA.
