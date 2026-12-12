from tests.conftest import PASSWORD, auth_header, login, register


def test_login_is_rate_limited_per_account(client):
    register(client)
    codes = [login(client, password="Wrong-Passphrase-1").status_code for _ in range(10)]
    assert codes[:8] == [401] * 8 and codes[8:] == [429, 429]
    assert "Retry-After" in login(client).headers  # even the right password waits during the lockout window
    assert login(client, email="other@example.com").status_code == 401  # other accounts are not affected


def test_register_is_rate_limited(client):
    codes = [register(client, email=f"u{i}@example.com", username=f"user{i}").status_code for i in range(12)]
    assert codes[:10] == [201] * 10 and codes[10:] == [429, 429]


def test_oversized_request_rejected_before_reading_body(client, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "MAX_UPLOAD_MB", 1)
    h = auth_header(client)
    r = client.post("/api/analyzer/scan", headers={**h, "Content-Length": str(5 * 1024 * 1024)}, content=b"x")
    assert r.status_code == 413


def test_openapi_hidden_in_production(monkeypatch):
    import importlib

    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "ENVIRONMENT", "production")
    import app.main as m

    m = importlib.reload(m)
    from fastapi.testclient import TestClient

    c = TestClient(m.app)
    assert c.get("/docs").status_code == 404 and c.get("/openapi.json").status_code == 404
    monkeypatch.setattr(get_settings(), "ENVIRONMENT", "test")
    importlib.reload(m)
