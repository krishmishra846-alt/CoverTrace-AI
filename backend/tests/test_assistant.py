from __future__ import annotations

import sys
from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app
from app.services.chat_context_builder import build_trusted_chat_context
from app.services.gemini_gateway import gemini_gateway
from app.services.sample_case import load_sample_case

client = TestClient(app)


def test_chat_context_builder_never_invents_missing_values():
    ctx_none = build_trusted_chat_context(None)
    assert ctx_none["has_case"] is False

    sample = load_sample_case(run_reset=True)
    ctx_pre = build_trusted_chat_context(sample)
    assert ctx_pre["has_case"] is True
    assert ctx_pre["audit_completed"] is False


def test_assistant_chat_handles_greeting_and_case_question_with_mocked_gateway(monkeypatch):
    client.post("/api/sample/load")
    client.post("/api/cases/CT-2048/analyze")

    captured_prompts = []

    def fake_generate_content(**kwargs):
        captured_prompts.append(kwargs["contents"])
        if len(captured_prompts) == 1:
            return SimpleNamespace(text="Hello! I'm CoverTrace. How can I help with your claim today?")
        return SimpleNamespace(text="निपटारा पत्रामध्ये ₹18,500 ची कपात खोलीच्या श्रेणीशी संबंधित आहे.")

    monkeypatch.setattr(gemini_gateway, "generate_content", fake_generate_content)

    # 1. Greeting
    g_res = client.post(
        "/api/assistant/chat",
        json={"case_id": "CT-2048", "message": "Hey hello", "language": "en"},
    )
    assert g_res.status_code == 200
    g_data = g_res.json()
    assert "Hello!" in g_data["message"]["content"]
    assert g_data["message"]["citations"] == []

    # 2. Follow-up Marathi deduction question using conversation_id
    m_res = client.post(
        "/api/assistant/chat",
        json={
            "case_id": "CT-2048",
            "conversation_id": g_data["conversation_id"],
            "message": "₹18,500 का कापले?",
            "language": "mr",
        },
    )
    assert m_res.status_code == 200
    m_data = m_res.json()
    assert m_data["message"]["language"] == "mr"
    assert "18,500" in m_data["message"]["content"]
    assert len(m_data["message"]["citations"]) >= 1
    assert "RECENT CONVERSATION" in captured_prompts[-1]


def test_assistant_chat_enforces_real_workspace_aal2():
    res = client.post(
        "/api/cases",
        headers={"Authorization": "Bearer dev-user:chat_alice:aal2"},
        json={"workspace_mode": "real", "case_type": "partial_settlement", "title": "Private Chat Case"},
    )
    cid = res.json()["case_id"]

    # AAL1 blocked
    r_aal1 = client.post(
        "/api/assistant/chat",
        headers={"Authorization": "Bearer dev-user:chat_alice:aal1"},
        json={"case_id": cid, "message": "Summarize my case", "language": "en"},
    )
    assert r_aal1.status_code == 403
    assert r_aal1.json()["detail"]["error"]["code"] == "MFA_REQUIRED"

    # Bob blocked
    r_bob = client.post(
        "/api/assistant/chat",
        headers={"Authorization": "Bearer dev-user:chat_bob:aal2"},
        json={"case_id": cid, "message": "Summarize my case", "language": "en"},
    )
    assert r_bob.status_code == 403

    client.delete(f"/api/cases/{cid}", headers={"Authorization": "Bearer dev-user:chat_alice:aal2"})
