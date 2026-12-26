# CoverTrace AI — Functional Interaction Inventory

Verified against `http://127.0.0.1:3000` (Next.js 15.5.31) and `http://127.0.0.1:8000` (FastAPI) via headless Google Chrome (`playwright-core`) and `pytest`.

| Route | Element / Control | Expected Operation | Observed Result | Status |
|---|---|---|---|---|
| `/` | Language switcher (`EN` / `हिन्दी` / `मराठी`) | Translates page headings, 3D Hero floating cards, and 5-step story | Verified in headless Chrome: Marathi & Hindi update DOM + 3D card overlays | PASS |
| `/` | Three.js Hero Canvas (`CoverTraceHeroCanvas`) | Renders interactive PBR 3D composition with mouse parallax | `canvasCount: 1`, 0 console/WebGL errors | PASS |
| `/` | Talk to CoverTrace launcher & input | Opens drawer, renders 3D Voice Orb, calls `POST /api/assistant/chat` | Returned real Gemini greeting response (`status 200`) | PASS |
| `/how-it-works` | Language switcher & Hero + Story | Renders localized 3D walkthrough in EN/HI/MR | `canvasCount: 1`, `mrLocalized: true`, 0 errors | PASS |
| `/demo` | Auto-load Sample Case (`CT-2048`) | Loads 4 synthetic PDFs without login or `Failed to fetch` | `hasSampleCase: true`, `hasFailedFetchToast: false` | PASS |
| `/demo` | `Reset Sample Case` button | Calls `POST /api/sample/reset` and restores `CT-2048` | Reset completed cleanly (`status 200`) | PASS |
| `/workspace/CT-2048/documents` | Document list & extracted facts view | Displays 4 synthetic PDFs and extracted fields | Loaded (`status 200`, `nonEmpty: true`) | PASS |
| `/workspace/CT-2048/audit` | 9-Tool Agent Graph & Findings | Displays bounded tool graph & audit findings | Loaded (`status 200`); full `/analyze` verified in `pytest` (`200`) | PASS |
| `/workspace/CT-2048/evidence` | Citation & PDF Evidence Viewer | Displays source document, page, and excerpt | Loaded (`status 200`, `nonEmpty: true`) | PASS |
| `/workspace/CT-2048/grievance` | Grievance Workbench | Editable draft + copy/export pack | Loaded (`status 200`, `nonEmpty: true`); PDF export verified in `pytest` | PASS |
| `/workspace/CT-2048/connect` | CoverTrace Connect | 3 recipient cards (EN/HI/MR) & message generation | Loaded (`status 200`, `nonEmpty: true`); generation verified in `pytest` | PASS |
| `/guest` | Temporary Guest Workspace entry | Displays retention notice & guest session flow | Loaded (`status 200`); session isolation verified in `pytest` | PASS |
| `/app` | Unauthenticated Real Workspace guard | Redirects unauthenticated visitors to `/auth/login` | Redirected to `http://127.0.0.1:3000/auth/login` | PASS |
| `/auth/login`, `/auth/sign-up`, `/auth/verify-email`, `/auth/setup-mfa`, `/auth/mfa-challenge` | Auth & TOTP MFA screens + `SecurityShield3D` | Renders auth forms + 3D security shield | All 5 routes loaded (`status 200`), 0 console errors | PASS |
