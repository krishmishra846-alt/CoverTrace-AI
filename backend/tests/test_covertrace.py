from __future__ import annotations

import sys
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app
from app.services.audit_rules import fmt_inr, to_decimal
from app.services.gemini_gateway import gemini_gateway
from app.services.rate_limiter import rate_limiter
from app.services.sample_case import load_sample_case

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_security_state(monkeypatch):
    monkeypatch.setattr(rate_limiter, "_consume_postgres", lambda *a, **kw: None)
    rate_limiter.reset_for_tests()
    gemini_gateway.reset_for_tests()
    yield
    rate_limiter.reset_for_tests()
    gemini_gateway.reset_for_tests()


def test_health_and_ready():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    r2 = client.get("/ready")
    assert r2.status_code == 200
    assert r2.json()["status"] == "ready"
    assert r2.json()["sample_pdfs_available"] is True


def test_decimal_inr_formatting():
    assert to_decimal("INR 1,84,500.00") == Decimal("184500.00")
    assert fmt_inr("184500.00") == "₹1,84,500"
    assert fmt_inr("42500.00") == "₹42,500"
    assert fmt_inr("142000.00") == "₹1,42,000"
    assert fmt_inr(None) == "Unknown"


def test_sample_case_full_audit_flow():
    # Reset sample case cleanly
    res = client.post("/api/sample/reset")
    assert res.status_code == 200
    case = res.json()
    cid = case["case_id"]
    assert cid == "CT-2048"
    assert len(case["documents"]) == 4

    # Check classifications
    doc_types = {d["doc_type"] for d in case["documents"]}
    assert "hospital_invoice" in doc_types
    assert "discharge_summary" in doc_types
    assert "settlement_letter" in doc_types
    assert ("policy_schedule" in doc_types or "insurance_policy" in doc_types)

    # Run bounded agent audit
    run_res = client.post(f"/api/cases/{cid}/analyze")
    assert run_res.status_code == 200
    audited = run_res.json()
    assert audited["case_status"] == "completed"
    assert len(audited["tool_events"]) == 9
    assert all(e["status"] == "completed" for e in audited["tool_events"])

    # Verify deterministic financial reconciliation
    fin = audited["financial_summary"]
    assert fin["billed_amount"] == "184500.00"
    assert fin["approved_amount"] == "142000.00"
    assert fin["total_difference"] == "42500.00"
    assert fin["line_items_sum"] == "184500.00"
    assert len(fin["duplicate_candidates"]) == 1
    assert fin["duplicate_candidates"][0]["line_ids"] == ["L09", "L10"]

    # Verify findings include red-team downgrade on room category deduction
    findings = audited["findings"]
    assert len(findings) >= 4
    room_f = next(f for f in findings if f["category"] == "Room Rent Limit")
    assert room_f["challenge"] is not None
    assert room_f["challenge"]["was_downgraded"] is True
    assert room_f["status"] == "needs_clarification"

    # Verify policy-supported exclusion and evidence gaps
    excl_f = next(f for f in findings if f["category"] == "Non-Payable Exclusion")
    assert excl_f["status"] == "likely_policy_supported"
    assert len(audited["evidence_gaps"]) >= 1

    # Verify PDF page image endpoint works
    first_doc_id = audited["documents"][0]["document_id"]
    img_res = client.get(f"/api/cases/{cid}/documents/{first_doc_id}/pages/1/image")
    assert img_res.status_code == 200
    assert img_res.headers["content-type"] == "image/png"
    assert len(img_res.content) > 500

    # Verify Grievance Pack PDF export works
    pdf_res = client.get(f"/api/cases/{cid}/pack.pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF")


def test_covertrace_connect_multilingual_and_validation():
    case = load_sample_case(run_reset=False)
    cid = case.case_id
    # Ensure audit has run
    client.post(f"/api/cases/{cid}/analyze")

    people_res = client.get(f"/api/cases/{cid}/people")
    assert people_res.status_code == 200
    people = people_res.json()
    assert len(people) == 3

    # Generate Multilingual Pack (EN, HI, MR)
    gen_res = client.post(f"/api/cases/{cid}/communications/generate", json={})
    assert gen_res.status_code == 200
    drafts = gen_res.json()
    assert len(drafts) == 3
    langs = {d["language"] for d in drafts}
    assert langs == {"en", "hi", "mr"}

    for d in drafts:
        # Protected amounts and identifiers must be preserved across all 3 languages
        assert d["validation"]["status"] == "verified"
        assert "₹1,84,500" in d["body"]
        assert "₹1,42,000" in d["body"]
        assert "₹42,500" in d["body"]
        assert "CLM-2026-0481" in d["body"]

    # Add a new person without gender disclosure (neutral respectful fallback)
    add_res = client.post(
        f"/api/cases/{cid}/people",
        json={
            "display_name": "Meera Joshi",
            "role": "family_member",
            "preferred_language": "mr",
            "communication_purpose": "family_update",
            "preferred_tone": "respectful",
        },
    )
    assert add_res.status_code == 201
    new_pid = add_res.json()["person_id"]
    assert add_res.json()["gender_preference"] is None

    # Generate for new person and verify neutral Marathi salutation
    gen_one = client.post(
        f"/api/cases/{cid}/communications/generate",
        json={"recipient_ids": [new_pid]},
    )
    assert gen_one.status_code == 200
    body = gen_one.json()[0]["body"]
    assert "नमस्कार Meera Joshi," in body

    # Clean up added person
    del_p = client.delete(f"/api/cases/{cid}/people/{new_pid}")
    assert del_p.status_code == 200


def test_create_upload_validation_and_delete_case():
    c_res = client.post("/api/cases", json={"case_type": "unexpected_deduction", "hospital_name": "Test Clinic"})
    assert c_res.status_code == 201
    cid = c_res.json()["case_id"]

    # Reject non-PDF upload
    bad_up = client.post(
        f"/api/cases/{cid}/documents",
        files={"files": ("notes.txt", b"hello world", "text/plain")},
    )
    assert bad_up.status_code == 400

    # Delete case
    d_res = client.delete(f"/api/cases/{cid}")
    assert d_res.status_code == 200
    assert d_res.json()["deleted"] is True

    # Confirm 404 after delete
    assert client.get(f"/api/cases/{cid}").status_code == 404
