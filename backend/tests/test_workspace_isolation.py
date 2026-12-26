from __future__ import annotations

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.storage import case_store
from app.main import app

client = TestClient(app)


def test_demo_workspace_is_accessible_without_login():
    res = client.post("/api/sample/load")
    assert res.status_code == 200
    data = res.json()
    assert data["case_id"] == "CT-2048"
    assert data["workspace_mode"] == "demo"
    assert data["is_sample"] is True

    # Cannot create a demo case via user create API
    bad = client.post("/api/cases", json={"workspace_mode": "demo", "case_type": "unsure"})
    assert bad.status_code == 403


def test_guest_session_isolation_blocks_cross_guest_idor():
    # Guest A creates a session and temporary case
    guest_a = TestClient(app)
    s_res = guest_a.post("/api/guest/session")
    assert s_res.status_code == 200
    assert s_res.json()["retention_hours"] == 24

    c_res = guest_a.post(
        "/api/cases",
        json={
            "workspace_mode": "guest",
            "case_type": "partial_settlement",
            "hospital_name": "Guest A Private Clinic",
        },
    )
    assert c_res.status_code == 201
    case_a = c_res.json()
    cid_a = case_a["case_id"]
    assert case_a["workspace_mode"] == "guest"
    assert case_a["expires_at"] is not None

    # Guest A can read own case
    assert guest_a.get(f"/api/cases/{cid_a}").status_code == 200

    # Guest B gets a different session and MUST be denied access to Guest A's case
    guest_b = TestClient(app)
    guest_b.post("/api/guest/session")
    denied = guest_b.get(f"/api/cases/{cid_a}")
    assert denied.status_code == 403

    # Search isolation: Guest B search does NOT include Guest A's case
    srch = guest_b.get("/api/search?q=Guest A Private Clinic")
    assert srch.status_code == 200
    assert srch.json()["count"] == 0

    # Unauthenticated deletion by Guest B must fail
    assert guest_b.delete(f"/api/cases/{cid_a}").status_code == 403

    # Cleanup by owner Guest A succeeds
    assert guest_a.delete(f"/api/cases/{cid_a}").status_code == 200


def test_real_workspace_requires_auth_and_blocks_cross_user_idor():
    # Unauthenticated user cannot create a Real Workspace case
    unauth = TestClient(app)
    r = unauth.post(
        "/api/cases",
        json={"workspace_mode": "real", "case_type": "claim_rejection"},
    )
    assert r.status_code == 401

    # Acting on behalf of another person requires explicit consent acknowledgement
    no_consent = unauth.post(
        "/api/cases",
        headers={"Authorization": "Bearer dev-user:alice"},
        json={
            "workspace_mode": "real",
            "case_type": "partial_settlement",
            "acting_on_behalf": True,
            "consent_acknowledged": False,
        },
    )
    assert no_consent.status_code == 400

    # Alice creates a Real Workspace case with consent
    a_res = unauth.post(
        "/api/cases",
        headers={"Authorization": "Bearer dev-user:alice"},
        json={
            "workspace_mode": "real",
            "case_type": "partial_settlement",
            "hospital_name": "Alice Real Hospital",
            "acting_on_behalf": True,
            "consent_acknowledged": True,
            "retention_policy": "7d",
        },
    )
    assert a_res.status_code == 201
    alice_case = a_res.json()
    aid = alice_case["case_id"]
    assert alice_case["workspace_mode"] == "real"
    assert alice_case["owner_id"] == "dev-user:alice"
    assert alice_case["consent_acknowledged_at"] is not None

    # Bob tries to access Alice's case -> 403 Forbidden
    assert (
        unauth.get(
            f"/api/cases/{aid}",
            headers={"Authorization": "Bearer dev-user:bob"},
        ).status_code
        == 403
    )

    # Bob's real case listing must NOT include Alice's case
    bob_list = unauth.get(
        "/api/cases?mode=real",
        headers={"Authorization": "Bearer dev-user:bob"},
    )
    assert bob_list.status_code == 200
    assert all(c["case_id"] != aid for c in bob_list.json())

    # Alice can archive, restore, export JSON, and delete her own case
    assert (
        unauth.post(
            f"/api/cases/{aid}/archive",
            headers={"Authorization": "Bearer dev-user:alice"},
        ).json()["archived_at"]
        is not None
    )
    assert (
        unauth.post(
            f"/api/cases/{aid}/restore",
            headers={"Authorization": "Bearer dev-user:alice"},
        ).json()["archived_at"]
        is None
    )
    exp = unauth.get(
        f"/api/cases/{aid}/export.json",
        headers={"Authorization": "Bearer dev-user:alice"},
    )
    assert exp.status_code == 200
    assert "guest_session_hash" not in exp.json()

    assert (
        unauth.delete(
            f"/api/cases/{aid}",
            headers={"Authorization": "Bearer dev-user:alice"},
        ).status_code
        == 200
    )


def test_guest_expiry_cleanup_and_consent_gated_migration():
    guest = TestClient(app)
    guest.post("/api/guest/session")
    c = guest.post(
        "/api/cases",
        json={"workspace_mode": "guest", "case_type": "unsure", "title": "Guest Migrate Test"},
    ).json()
    gid = c["case_id"]

    # Migration without explicit confirmation MUST fail
    bad_mig = guest.post(
        f"/api/cases/{gid}/migrate-to-account",
        headers={"Authorization": "Bearer dev-user:alice"},
        json={"confirmed": False},
    )
    assert bad_mig.status_code == 400

    # Migration with confirmation + matching guest cookie + auth succeeds
    ok_mig = guest.post(
        f"/api/cases/{gid}/migrate-to-account",
        headers={"Authorization": "Bearer dev-user:alice"},
        json={"confirmed": True},
    )
    assert ok_mig.status_code == 200
    migrated = ok_mig.json()
    assert migrated["workspace_mode"] == "real"
    assert migrated["owner_id"] == "dev-user:alice"
    assert migrated["guest_session_hash"] is None
    assert migrated["expires_at"] is None

    # Clean up migrated case
    guest.delete(f"/api/cases/{gid}", headers={"Authorization": "Bearer dev-user:alice"})

    # Test automatic expiry cleanup
    exp_case = guest.post(
        "/api/cases",
        json={"workspace_mode": "guest", "case_type": "unsure", "title": "Expired Temp Case"},
    ).json()
    eid = exp_case["case_id"]
    rec = case_store.get(eid)
    rec.expires_at = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    case_store.save(rec)

    purge_res = guest.post("/api/guest/cleanup")
    assert purge_res.status_code == 200
    assert eid in purge_res.json()["purged_case_ids"]
    assert case_store.get(eid) is None
