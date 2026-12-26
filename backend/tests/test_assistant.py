from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app

client = TestClient(app)


def test_talk_to_covertrace_grounded_en_hi_mr():
    client.post("/api/sample/load")
    client.post("/api/cases/CT-2048/analyze")

    for lang in ("en", "hi", "mr"):
        res = client.post(
            "/api/cases/CT-2048/assistant/ask",
            json={"question": "Why was ₹18,500 deducted for the room?", "language": lang},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["case_id"] == "CT-2048"
        assert body["language"] == lang
        assert "18,500" in body["answer"]
        assert len(body["citations"]) >= 1
