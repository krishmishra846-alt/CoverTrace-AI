# CoverTrace AI — Real Browser QA Report

- **Browser:** Headless Google Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`) driven via `playwright-core`
- **Targets:** Frontend `http://127.0.0.1:3000`, Backend `http://127.0.0.1:8000`
- **Viewports Tested:** Desktop (`1440x900`) and Mobile (`390x844`)

## Summary Counts
- **Routes Loaded & Verified (200 OK):** 17 routes (`/`, `/how-it-works`, `/demo`, `/workspace/CT-2048/documents`, `/audit`, `/evidence`, `/grievance`, `/connect`, `/guest`, `/auth/login`, `/auth/sign-up`, `/auth/verify-email`, `/auth/setup-mfa`, `/auth/mfa-challenge`, `/app` -> `/auth/login`, plus `/health` & `/ready`)
- **Console Errors:** `0`
- **Uncaught Page Errors:** `0`
- **Failed Network Requests (>= 400):** `0`
- **Mobile (`390x844`) Horizontal Overflow:** `0` across `/`, `/how-it-works`, `/demo`, `/guest`, `/workspace/CT-2048/audit` (`scrollWidth === 390 === innerWidth`)

## Key Functional Checks
- **Demo Workspace (`/demo`):** Loaded `CT-2048` cleanly with zero `"Failed to fetch"` toasts; `Reset Sample Case` executed cleanly.
- **Talk to CoverTrace:** Sent `"Hey hello"` and received a live Gemini response inside `[role="dialog"]` without rate-limit or network errors.
- **Real Workspace Guard (`/app`):** Unauthenticated visit redirected cleanly to `/auth/login`.
