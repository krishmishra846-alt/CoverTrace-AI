# CoverTrace AI — Live Judge Demo (`CT-2048`) Verification Report

**Production Demo URL:** `https://covertrace-ai.vercel.app/demo`  
**Production Backend:** `https://covertrace-ai-backend.onrender.com`  
**Synthetic Case:** `CT-2048` (`Ananya Mishra` · `Suraksha Health Assurance Ltd.` · `CLM-2026-0481`)

## 1. Live 3× Repeatability Test Results
Executed 3 consecutive live `POST /api/sample/load` + `GET /api/cases/CT-2048` checks against production Render (non-destructive):

| Run | Case ID | Documents | Findings | Billed Amount | Result |
|---:|---|---:|---:|---:|---|
| 1 | `CT-2048` | `4` | `5` | `184500.00` | **PASS** |
| 2 | `CT-2048` | `4` | `5` | `184500.00` | **PASS** |
| 3 | `CT-2048` | `4` | `5` | `184500.00` | **PASS** |

## 2. Live Browser Workspace Walkthrough (`https://covertrace-ai.vercel.app`)
- `/demo` — HTTP 200, `0` console errors, `0` failed requests, `0` overflow (`320px–1440px`).
- `/workspace/CT-2048/documents` — HTTP 200, lists all 4 synthetic PDFs with page counts, extracted facts, and the newly added localized 1–1.5 min audit disclaimer above `Run audit agent`.
- `/workspace/CT-2048/audit` — HTTP 200, displays `₹1,84,500` billed, `₹1,42,000` approved, `₹42,500` difference, 9-Tool Bounded Supervisor Graph, and 5 evidence-backed findings.
- `/workspace/CT-2048/evidence` — HTTP 200, side-by-side PDF excerpt (`Settlement_Letter.pdf p.1`, `Health_Policy_Schedule.pdf p.2 Clause 3.1`) and amber Red-Team `Needs Clarification` challenge card.
- `/workspace/CT-2048/grievance` & `/workspace/CT-2048/connect` — HTTP 200, editable grievance pack and EN/HI/MR Connect updates, `0` console errors.
