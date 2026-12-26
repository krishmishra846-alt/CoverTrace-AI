# CoverTrace AI — Dependency & Supply-Chain Security Audit

## 1. Frontend (`frontend/package.json`, Next.js `15.5.31`)
Ran `npm audit --omit=dev --audit-level=moderate`:
- **Findings:** `2` transitive advisories (`1` moderate, `1` high) on `postcss <=8.5.22` bundled inside `node_modules/next/node_modules/postcss` (`GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849`).
- **Risk Assessment (P2 / Build-Time Only):** CoverTrace does not process untrusted user-supplied CSS at runtime; PostCSS runs strictly during static build compilation on trusted Tailwind/repository stylesheets.
- **Remediation Decision:** `npm audit fix --force` requires a breaking major jump to `next@16.5.3`. Preserved stable Next.js `15.5.31` build per non-breaking release policy; schedule Next.js `16.x` migration in a dedicated upgrade branch.

## 2. Backend (`backend/requirements.txt`)
- Verified critical production dependencies installed and tested (`17/17` pytest passing): `fastapi`, `pydantic`, `PyJWT[crypto]>=2.9.0`, `pymupdf`, `reportlab`, `google-genai`, `supabase`, `httpx`.
- Non-blocking `FutureWarning`: `fitz` alias in PyMuPDF (safe to migrate to `import pymupdf` in a future maintenance pass).

## 3. Tracked-File Secret Scan
- Scanned all tracked files (`git ls-files`) against Gemini, Supabase secret, Render, Stripe, and PEM private-key patterns.
- **Result:** **`0` secret hits (`SECRET_HITS=0`)**. `.env`, `.env.local`, and `.env.*.local` remain excluded in `.gitignore`.
