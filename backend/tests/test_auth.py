import time
import uuid
from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import get_settings
from app.models import User
from tests.conftest import PASSWORD, auth_header, login, register


def test_register_login_me(client):
    r = register(client)
    assert r.status_code == 201
    body = r.json()
    assert body["email"] == "alice@example.com" and "password" not in body and "password_hash" not in body

    r = login(client)
    assert r.status_code == 200
    data = r.json()
    assert data["token_type"] == "bearer" and data["user"]["username"] == "alice"

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert me.status_code == 200 and me.json()["email"] == "alice@example.com"


def test_password_stored_as_argon2id_hash(client, db):
    register(client)
    user = db.query(User).one()
    assert user.password_hash.startswith("$argon2id$")
    assert PASSWORD not in user.password_hash


def test_duplicate_email_and_username(client):
    assert register(client).status_code == 201
    assert register(client, username="other").status_code == 409
    assert register(client, email="other@example.com").status_code == 409
    assert register(client, email="other@example.com", username="ALICE").status_code == 409  # case-insensitive


def test_email_is_case_insensitive(client):
    register(client, email="Alice@Example.com")
    assert login(client, email="ALICE@example.COM").status_code == 200
    assert register(client, email="alice@example.com", username="bob").status_code == 409


def test_validation_errors_are_readable(client):
    r = register(client, password="short")
    assert r.status_code == 422 and isinstance(r.json()["detail"], str)
    assert register(client, email="not-an-email").status_code == 422
    assert register(client, username="a b!").status_code == 422
    assert register(client, username="ab").status_code == 422
    assert register(client, password="x" * 129).status_code == 422


def test_wrong_password_and_unknown_user_look_identical(client):
    register(client)
    a = login(client, password="Wrong-Passphrase-1")
    b = login(client, email="nobody@example.com")
    assert a.status_code == b.status_code == 401
    assert a.json() == b.json()


def test_me_requires_valid_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def _token(sub, **overrides):
    s = get_settings()
    payload = {"sub": sub, "iat": int(time.time()), "exp": int(time.time()) + 600, **overrides}
    return jwt.encode(payload, s.JWT_SECRET_KEY, algorithm=s.JWT_ALGORITHM)


def test_tampered_expired_and_foreign_tokens_rejected(client):
    h = auth_header(client)
    good = h["Authorization"].split()[1]
    assert client.get("/api/auth/me", headers=h).status_code == 200

    tampered = good[:-3] + ("AAA" if not good.endswith("AAA") else "BBB")
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {tampered}"}).status_code == 401

    uid = client.get("/api/auth/me", headers=h).json()["id"]
    expired = _token(uid, exp=int(time.time()) - 10)
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401

    wrong_key = jwt.encode({"sub": uid, "exp": int(time.time()) + 600}, "another-secret-" + "y" * 40, algorithm="HS256")
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {wrong_key}"}).status_code == 401

    none_alg = jwt.encode({"sub": uid, "exp": int(time.time()) + 600}, None, algorithm="none")
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {none_alg}"}).status_code == 401


def test_token_for_deleted_or_inactive_user_rejected(client, db):
    h = auth_header(client)
    user = db.query(User).one()
    user.is_active = False
    db.commit()
    assert client.get("/api/auth/me", headers=h).status_code == 401
    assert login(client).status_code == 401

    user.is_active = True
    db.commit()
    assert client.get("/api/auth/me", headers=h).status_code == 200
    db.delete(user)
    db.commit()
    assert client.get("/api/auth/me", headers=h).status_code == 401


def test_token_with_unknown_user_id(client):
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {_token(str(uuid.uuid4()))}"}).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {_token('not-a-uuid')}"}).status_code == 401
