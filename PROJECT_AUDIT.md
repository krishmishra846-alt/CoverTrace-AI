# CoverTrace AI — Project Audit

Generated: 2026-12-26 (verified against live codebase & hardware)

## 1. Hardware & Toolchain Inspection
- **GPU:** `NVIDIA GeForce RTX 3050 6GB Laptop GPU` (Driver `617.42`, `6144 MiB` total / `5614 MiB` free VRAM)
- **Blender:** Not installed (`blender` command unavailable; `winget` lists `BlenderFoundation.Blender 5.3.1` as installable). Procedural Three.js WebGL PBR (`MeshPhysicalMaterial` / `MeshStandardMaterial`) is used as the active 3D runtime engine with `dpr <= 1.5`, `IntersectionObserver` offscreen pause, `prefers-reduced-motion` static fallback, and full `.dispose()` cleanup.
- **Frontend Stack:** Next.js 15.5.31, React 19.1.0, Tailwind CSS, `framer-motion` 15.0.3, `three`, `lucide-react` 1.96.0, `@supabase/supabase-js` 2.121.0.
- **Backend Stack:** FastAPI, Pydantic v2, PyMuPDF (`pymupdf`), BM25, Python `Decimal`, ReportLab, `google-genai` (`gemini-3.5-flash-lite`), `PyJWKClient` AAL2 JWT validation, `LayeredRateLimiter`, `GeminiGateway`.

## 2. Frontend Routes (20 Pages)
- **Public / Marketing:** `/`, `/how-it-works`
- **Isolated Workspaces Entry:** `/demo`, `/guest`, `/app`
- **Authentication & Mandatory MFA:** `/auth/sign-up`, `/auth/login`, `/auth/verify-email`, `/auth/setup-mfa`, `/auth/mfa-challenge`
- **Real Workspace Settings:** `/app/settings`, `/app/settings/security`
- **Case Investigation Workspace:** `/workspace`, `/workspace/new`, `/workspace/[caseId]`, `/workspace/[caseId]/documents`, `/workspace/[caseId]/audit`, `/workspace/[caseId]/evidence`, `/workspace/[caseId]/grievance`, `/workspace/[caseId]/connect`

## 3. Backend API Modules
- `routes_cases.py`: Case CRUD, PDF upload/download/page preview, extracted facts review/save, bounded 9-tool agent `/analyze`, grievance draft save/export PDF, CoverTrace Connect people & multilingual generation.
- `routes_workspaces.py`: Demo sample load/reset (`CT-2048`), Guest HttpOnly cookie session management & consent-gated migration, Real workspace AAL2-enforced endpoints.
- `routes_assistant.py`: `POST /api/assistant/chat` and `POST /api/cases/{case_id}/assistant/ask` backed by `GeminiGateway` + `chat_context_builder.py`.

## 4. Prioritized Upgrade & QA Checklist
1. Extend `SecurityShield3D` across `/auth/sign-up`, `/auth/verify-email`, `/auth/mfa-challenge`, and `/app/settings/security` (keeping QR code static & scannable).
2. Run real browser QA across Desktop (`1440x900`) and Mobile (`390x844`), testing all 3 languages (EN/HI/MR), Demo flow, Guest flow, Auth/MFA guards, Talk to CoverTrace, and console/network health.
3. Fix any discovered P0/P1/P2 defects and produce the full QA & audit reports.
