"""Test setup. Tests run against SQLite in memory by default; set TEST_DATABASE_URL to use PostgreSQL."""

import os

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-" + "x" * 40)
os.environ.setdefault("DATABASE_URL", "sqlite://")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import get_db
from app.main import app
from app.models import Base

TEST_DB = os.environ.get("TEST_DATABASE_URL")


@pytest.fixture(autouse=True)
def _temp_storage(tmp_path, monkeypatch):
    """Every test gets its own empty storage folder."""
    from app.core.config import get_settings
    from app.core.storage import get_storage

    monkeypatch.setattr(get_settings(), "STORAGE_BACKEND", "local")
    monkeypatch.setattr(get_settings(), "STORAGE_DIR", str(tmp_path / "storage"))
    get_storage.cache_clear()
    yield tmp_path / "storage"
    get_storage.cache_clear()


@pytest.fixture(autouse=True)
def _fresh_rate_limits():
    from app.core.rate_limit import reset_rate_limits

    reset_rate_limits()
    yield


@pytest.fixture()
def engine():
    if TEST_DB:
        eng = create_engine(TEST_DB.replace("postgresql://", "postgresql+psycopg://"))
    else:
        eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.drop_all(eng)
    Base.metadata.create_all(eng)
    yield eng
    Base.metadata.drop_all(eng)
    eng.dispose()


@pytest.fixture()
def db(engine):
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with Session() as s:
        yield s


@pytest.fixture()
def client(engine):
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override():
        with Session() as s:
            yield s

    app.dependency_overrides[get_db] = override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


PASSWORD = "Str0ng-Passphrase!"


def register(client, email="alice@example.com", username="alice", password=PASSWORD):
    return client.post("/api/auth/register", json={"username": username, "email": email, "password": password})


def login(client, email="alice@example.com", password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def auth_header(client, email="alice@example.com", username="alice"):
    register(client, email=email, username=username)
    token = login(client, email=email).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def make_png(w=64, h=64, mode="RGB", seed=1) -> bytes:
    """A noisy but smooth-ish test image made on the fly (no stored sample files)."""
    from io import BytesIO

    import numpy as np
    from PIL import Image

    rng = np.random.default_rng(seed)
    base = np.linspace(0, 255, w)[None, :, None] * np.ones((h, 1, 3))
    arr = np.clip(base + rng.normal(0, 12, (h, w, 3)), 0, 255).astype("uint8")
    if mode == "RGBA":
        arr = np.dstack([arr, rng.integers(0, 256, (h, w, 1), dtype="uint8")])
    out = BytesIO()
    Image.fromarray(arr).save(out, format="PNG")
    return out.getvalue()
