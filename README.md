# CoverTrace AI

> **Every deduction, traced to its source.**
> Evidence-first AI health-insurance claim auditing, red-team verification, and multilingual communication agent.

Built for **AI Agent Hackathon 2026 | Cosmicraft Labs (Open Innovation)**.

---

## Problem Statement

After a partial insurance settlement or claim rejection, patients and families receive confusing deduction statements scattered across long policy PDFs, itemised hospital invoices, and discharge summaries. Non-experts struggle to verify:
- What was deducted and why?
- Which exact policy clause permits or restricts it?
- Whether the financial arithmetic reconciles?
- What supporting documents or endorsements are missing?
- How to communicate the same verified facts to a **Marathi-speaking patient**, a **Hindi-speaking family coordinator**, and an **English-speaking insurance grievance officer**.

## Solution: Investigate · Challenge · Communicate

1. **Investigate (Bounded Supervisor Agent):** Classifies documents, extracts facts with source citations, retrieves policy clauses via section-aware BM25 search, and runs **deterministic Python `Decimal` reconciliation** (never letting the LLM do currency math).
2. **Challenge (Red-Team Counter-Evidence):** Steelmans the insurer's position for every proposed mismatch, lists falsification criteria and missing endorsements, and downgrades unsupported conclusions to *Needs Clarification*.
3. **Communicate (CoverTrace Connect):** Generates recipient-specific messages in **English (`en`)**, **Hindi (`hi`)**, and **Marathi (`mr`)** directly from the verified canonical case state — never by translating one language draft into another. Includes optional respectful honorific/gender preferences (never inferred) and post-generation protected-fact validation.

---

## Agent Architecture & Tools

The supervisor agent (`backend/app/agents/orchestrator.py`) supports genuine **Gemini function calling** via the official `google-genai` SDK (`GEMINI_MODEL` env var, configurable) and transparently reports `runtime_mode` (`gemini_function_calling` or `deterministic_fallback` when no API key is configured).

| # | Tool | Purpose |
|---|---|---|
| 1 | `classify_documents` | Identifies policy, schedule, invoice, discharge summary, settlement/rejection letter |
| 2 | `extract_case_facts` | Extracts structured fields with exact document ID, page number, and source excerpt |
| 3 | `retrieve_policy_clauses` | Heading-aware BM25 retrieval over policy sections with page citations |
| 4 | `reconcile_bill` | Deterministic Python `Decimal` line-item sum, balance check, co-pay check, duplicate-like line flagging |
| 5 | `check_policy_limits` | Evaluates room-rent eligibility, co-payment, exclusions, and waiting period conditions |
| 6 | `compare_decision` | Compares insurer reasons against clauses, bills, and dates |
| 7 | `find_evidence_gaps` | Flags missing annexures, unreadable/scanned pages, and unresolved questions |
| 8 | `challenge_findings` | Red-team counter-evidence check; downgrades unsupported findings |
| 9 | `draft_grievance_pack` | Generates executive summary, issue table, evidence index, editable draft, and official escalation routes |

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React, TypeScript, Tailwind CSS, Lucide Icons, Noto Sans Devanagari + Plus Jakarta Sans
- **Backend:** Python 3.11, FastAPI, Pydantic v2, PyMuPDF, ReportLab, Google GenAI SDK (`google-genai`), Decimal arithmetic
- **Testing:** `pytest`, ESLint, TypeScript `tsc`, Next.js production build
- **Deployment:** Vercel (frontend) + Render (backend)

---

## Local Setup

### 1. Generate Synthetic Sample PDFs
```bash
backend/.venv/Scripts/python.exe sample_data/generate_sample_pdfs.py
```

### 2. Backend (FastAPI)
```bash
cd backend
uv venv .venv --python 3.11
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.venv/Scripts/uvicorn.exe app.main:app --reload --port 8000
```
- Health check: `http://localhost:8000/health`
- Readiness & runtime mode: `http://localhost:8000/ready`

### 3. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

### 4. Environment Variables
Copy `.env.example` to `.env` (never commit real API keys or patient documents):
- `GEMINI_API_KEY`: Optional for Gemini function calling (`deterministic_fallback` works out of the box)
- `GEMINI_MODEL`: Default `gemini-2.5-flash`
- `CORS_ORIGINS`: Allowed frontend origins
- `NEXT_PUBLIC_API_URL`: Backend base URL (default `http://localhost:8000`)

---

## Running Tests

```bash
# Backend pytest
backend/.venv/Scripts/pytest.exe backend/tests -v

# Frontend checks
cd frontend
npm run lint
npm run build
```

---

## Security, Privacy & Known Limitations

- **Disclaimer:** CoverTrace AI provides document analysis and grievance preparation assistance. It does not determine legal entitlement, guarantee claim recovery, or replace qualified professional advice.
- **No Automatic Sending:** All grievance drafts and Connect messages require human review and manual copy/export.
- **Untrusted Document Handling:** PDF text is treated strictly as evidence to analyze, never as instructions to follow.
- **Synthetic Data Only:** Public demo case `CT-2048` uses 100% fictional policyholder, hospital, and insurer details.
- **Storage Note:** Local JSON file storage in `backend/data/` is used for hackathon MVP portability; free-tier container restarts may reset uploaded temporary files.
- **OCR:** Text-based PDFs are extracted with PyMuPDF. Low-text/scanned pages are explicitly flagged rather than silently hallucinated.
