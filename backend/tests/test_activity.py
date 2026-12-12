from app.models import EncryptionHistory, ImageHistory, SecurityReport, SharedFile
from app.services import activity_service
from datetime import datetime, timedelta, timezone

from tests.conftest import auth_header


def _user_id(client, h):
    return client.get("/api/auth/me", headers=h).json()["id"]


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_endpoints_require_auth(client):
    assert client.get("/api/history").status_code == 401
    assert client.get("/api/dashboard/stats").status_code == 401


def test_new_user_has_all_zero_stats_and_empty_history(client):
    h = auth_header(client)
    assert client.get("/api/history", headers=h).json() == []
    s = client.get("/api/dashboard/stats", headers=h).json()
    assert s["total_messages_encrypted"] == s["total_images_processed"] == 0
    assert s["total_links_generated"] == s["total_security_scans"] == 0
    assert all(v == 0 for v in s["overview"].values())
    assert s["recent_activities"] == [] and len(s["daily_activity"]) == 7
    assert all(d["count"] == 0 for d in s["daily_activity"])


def test_stats_and_history_reflect_real_records(client, db):
    import uuid

    h = auth_header(client)
    uid = uuid.UUID(_user_id(client, h))
    activity_service.log_text_operation(db, uid, "text_encrypt", "success")
    activity_service.log_text_operation(db, uid, "text_encrypt", "success")
    activity_service.log_text_operation(db, uid, "text_decrypt", "failed", "Wrong password")
    activity_service.log_image_operation(db, uid, "image_encode", "success", "/etc/../pic.png", 1234)
    db.add(SharedFile(user_id=uid, file_name="a.cvault", storage_key="k1", size_bytes=10, token_hash="a" * 64,
                      one_time=False, expires_at=datetime.now(timezone.utc) + timedelta(hours=1)))
    db.add(SharedFile(user_id=uid, file_name="b.cvault", storage_key="k2", size_bytes=10, token_hash="b" * 64,
                      one_time=True, access_count=1, expires_at=datetime.now(timezone.utc) + timedelta(hours=1)))
    db.add(SecurityReport(user_id=uid, file_name="x.png", file_size=5, sha256="c" * 64, verdict="possible_hidden_data",
                          integrity_status="no_reference", summary="s", report={}))
    db.commit()

    s = client.get("/api/dashboard/stats", headers=h).json()
    assert s["total_messages_encrypted"] == 2
    assert s["overview"]["text_decrypt"] == 0  # failed ops are not counted as successes
    assert s["total_images_processed"] == 1
    assert s["total_links_generated"] == 2 and s["overview"]["links_active"] == 1  # used one-time link is inactive
    assert s["total_security_scans"] == 1 and s["overview"]["scans_flagged"] == 1
    assert sum(d["count"] for d in s["daily_activity"]) == 7
    assert len(s["recent_activities"]) == 5

    hist = client.get("/api/history", headers=h).json()
    assert len(hist) == 7
    assert [i["file_name"] for i in client.get("/api/history?category=image", headers=h).json()] == ["pic.png"]
    assert len(client.get("/api/history?category=text&status=failed", headers=h).json()) == 1
    assert len(client.get("/api/history?q=pic", headers=h).json()) == 1
    assert client.get("/api/history?category=bogus", headers=h).status_code == 422


def test_users_cannot_see_each_others_records(client, db):
    import uuid

    ha = auth_header(client, "a@example.com", "usera")
    hb = auth_header(client, "b@example.com", "userb")
    activity_service.log_text_operation(db, uuid.UUID(_user_id(client, ha)), "text_encrypt", "success")
    assert len(client.get("/api/history", headers=ha).json()) == 1
    assert client.get("/api/history", headers=hb).json() == []
    assert client.get("/api/dashboard/stats", headers=hb).json()["total_messages_encrypted"] == 0


def test_cors_allows_frontend_origin_only(client):
    ok = client.options("/api/auth/login", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    bad = client.options("/api/auth/login", headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "POST"})
    assert "access-control-allow-origin" not in bad.headers


def test_security_headers(client):
    r = client.get("/health")
    assert r.headers["x-content-type-options"] == "nosniff" and r.headers["x-frame-options"] == "DENY"
