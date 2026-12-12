import os
import threading
import uuid
from datetime import datetime, timedelta, timezone

import httpx
import pytest
from sqlalchemy.orm import sessionmaker

from app.core.errors import OperationError
from app.core.storage import LocalStorage, StorageError, SupabaseStorage
from app.models import AccessLog, SharedFile
from app.services import sharing_service
from tests.conftest import TEST_DB, auth_header

SECRET = b"CONFIDENTIAL-CONTENTS-1234567890"


def create(client, h, data=SECRET, name="report.pdf", **form):
    form = {"expiry": "24h", "one_time": "false", **form}
    return client.post("/api/sharing/create", headers=h, files={"file": (name, data, "application/pdf")}, data=form)


def access(client, token, password=None):
    return client.post("/api/sharing/access", json={"token": token, "password": password})


def test_create_and_download_roundtrip(client, db, _temp_storage):
    h = auth_header(client)
    r = create(client, h)
    assert r.status_code == 201
    link = r.json()
    assert link["file_name"] == "report.pdf" and link["password_protected"] is False and link["one_time"] is False
    # database holds only the HASH of the token, no file bytes
    row = db.query(SharedFile).one()
    assert row.token_hash != link["token"] and len(row.token_hash) == 64
    assert sharing_service.hash_token(link["token"]) == row.token_hash
    # stored file is encrypted at rest
    stored = (_temp_storage / row.storage_key).read_bytes()
    assert SECRET not in stored
    # public download needs no login
    d = access(client, link["token"])
    assert d.status_code == 200 and d.content == SECRET
    assert 'filename="report.pdf"' in d.headers["content-disposition"]
    assert db.query(AccessLog).filter_by(success=True).count() == 1


def test_one_time_link_works_once_then_file_is_deleted(client, db, _temp_storage):
    h = auth_header(client)
    tok = create(client, h, one_time="true").json()["token"]
    assert access(client, tok).status_code == 200
    again = access(client, tok)
    assert again.status_code == 410 and "already been used" in again.json()["detail"]
    row = db.query(SharedFile).one()
    assert not (_temp_storage / row.storage_key).exists() and row.file_deleted_at is not None


def test_max_access_limit(client):
    h = auth_header(client)
    tok = create(client, h, max_access="2").json()["token"]
    assert [access(client, tok).status_code for _ in range(3)] == [200, 200, 410]


def test_expired_link(client, db):
    h = auth_header(client)
    tok = create(client, h).json()["token"]
    row = db.query(SharedFile).one()
    row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()
    r = access(client, tok)
    assert r.status_code == 410 and "expired" in r.json()["detail"]
    assert db.query(AccessLog).filter_by(reason="expired").count() == 1


def test_revoke_only_by_owner_and_blocks_access(client, db, _temp_storage):
    ha, hb = auth_header(client, "a@example.com", "usera"), auth_header(client, "b@example.com", "userb")
    link = create(client, ha).json()
    assert client.delete(f"/api/sharing/{link['id']}", headers=hb).status_code == 404  # not yours
    assert access(client, link["token"]).status_code == 200
    assert client.delete(f"/api/sharing/{link['id']}", headers=ha).status_code == 200
    r = access(client, link["token"])
    assert r.status_code == 410 and "revoked" in r.json()["detail"]
    assert not any(_temp_storage.iterdir())
    assert client.delete(f"/api/sharing/{link['id']}").status_code == 401
    assert client.delete(f"/api/sharing/{uuid.uuid4()}", headers=ha).status_code == 404


def test_password_protected_link_and_wrong_password_does_not_consume(client, db):
    h = auth_header(client)
    link = create(client, h, one_time="true", password="open-sesame").json()
    assert link["password_protected"] is True
    assert db.query(SharedFile).one().password_hash.startswith("$argon2id$")
    tok = link["token"]
    assert access(client, tok).status_code == 403
    assert access(client, tok, "wrong-one").status_code == 403
    ok = access(client, tok, "open-sesame")  # one-time link still available after failed attempts
    assert ok.status_code == 200 and ok.content == SECRET
    assert access(client, tok, "open-sesame").status_code == 410
    reasons = [r.reason for r in db.query(AccessLog).order_by(AccessLog.accessed_at).all()]
    assert reasons.count("password_required") == 1 and reasons.count("wrong_password") == 1 and reasons.count("ok") == 1


def test_wrong_password_is_rate_limited(client):
    h = auth_header(client)
    tok = create(client, h, password="open-sesame").json()["token"]
    codes = [access(client, tok, f"guess-{i}").status_code for i in range(12)]
    assert codes[:10] == [403] * 10 and codes[10] == 429


def test_unknown_or_malformed_token(client):
    assert access(client, "x" * 43).status_code == 404
    assert client.post("/api/sharing/access", json={"token": "short"}).status_code == 422


def test_validation_and_auth(client):
    assert client.post("/api/sharing/create", files={"file": ("a.txt", b"x")}, data={}).status_code == 401
    h = auth_header(client)
    assert create(client, h, expiry="1y").status_code == 400
    assert create(client, h, max_access="0").status_code == 400
    assert create(client, h, password="abc").status_code == 400
    assert client.post("/api/sharing/create", headers=h, files={"file": ("a.txt", b"")}, data={"expiry": "1h"}).status_code == 400


def test_list_has_no_tokens_and_shows_status(client):
    h = auth_header(client)
    create(client, h, one_time="true")
    link2 = create(client, h).json()
    client.delete(f"/api/sharing/{link2['id']}", headers=h)
    items = client.get("/api/sharing", headers=h).json()
    assert sorted(i["status"] for i in items) == ["active", "revoked"]
    assert all("token" not in i for i in items)
    other = auth_header(client, "b@example.com", "userb")
    assert client.get("/api/sharing", headers=other).json() == []


def test_dashboard_counts_active_links(client):
    h = auth_header(client)
    t1 = create(client, h, one_time="true").json()["token"]
    create(client, h)
    access(client, t1)
    s = client.get("/api/dashboard/stats", headers=h).json()
    assert s["total_links_generated"] == 2 and s["overview"]["links_active"] == 1
    assert {a["operation"] for a in s["recent_activities"]} == {"link_create"}


def test_storage_failure_gives_access_back(client, db, monkeypatch):
    h = auth_header(client)
    tok = create(client, h, one_time="true").json()["token"]
    from app.core import storage

    monkeypatch.setattr(storage.LocalStorage, "get", lambda self, key: (_ for _ in ()).throw(StorageError("boom")))
    assert access(client, tok).status_code == 503
    assert db.query(SharedFile).one().access_count == 0
    monkeypatch.undo()
    assert access(client, tok).status_code == 200


def test_expired_files_are_purged_on_next_create(client, db, _temp_storage):
    h = auth_header(client)
    create(client, h)
    row = db.query(SharedFile).one()
    row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.commit()
    old_key = row.storage_key
    create(client, h)
    assert not (_temp_storage / old_key).exists()


def test_local_storage_rejects_path_tricks(tmp_path):
    s = LocalStorage(str(tmp_path))
    for bad in ["../etc/passwd", "a/b", "", "XYZ", "g" * 32]:
        with pytest.raises(StorageError):
            s.put(bad, b"x")


def test_supabase_storage_uses_private_authenticated_requests():
    seen = []

    def handler(req: httpx.Request) -> httpx.Response:
        seen.append((req.method, str(req.url), req.headers.get("authorization")))
        return httpx.Response(200, content=b"bytes") if req.method == "GET" else httpx.Response(200, json={})

    s = SupabaseStorage("https://x.supabase.co", "service-key", "private-bucket", httpx.Client(transport=httpx.MockTransport(handler)))
    key = "a" * 32
    s.put(key, b"data"); assert s.get(key) == b"bytes"; s.delete(key)
    assert [m for m, *_ in seen] == ["POST", "GET", "DELETE"]
    assert all(u == f"https://x.supabase.co/storage/v1/object/private-bucket/{key}" and a == "Bearer service-key" for _, u, a in seen)
    failing = SupabaseStorage("https://x.supabase.co", "k", "b", httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(500))))
    with pytest.raises(StorageError):
        failing.put(key, b"x")


@pytest.mark.skipif(not TEST_DB, reason="needs real PostgreSQL (set TEST_DATABASE_URL) to prove atomic one-time access")
def test_one_time_link_is_atomic_under_concurrency(client, engine):
    h = auth_header(client)
    tok = create(client, h, one_time="true").json()["token"]
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    results, barrier = [], threading.Barrier(12)

    def worker():
        with Session() as s:
            barrier.wait()
            try:
                sharing_service.access_share(s, tok, None, "1.2.3.4")
                results.append("ok")
            except OperationError as e:
                results.append(e.status_code)

    threads = [threading.Thread(target=worker) for _ in range(12)]
    [t.start() for t in threads]; [t.join() for t in threads]
    assert results.count("ok") == 1 and results.count(410) == 11
