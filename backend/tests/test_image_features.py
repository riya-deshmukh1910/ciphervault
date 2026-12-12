from io import BytesIO

import numpy as np
from PIL import Image

from app.models import ImageHistory
from app.services import stego_service
from tests.conftest import auth_header, make_png

PW = "stego-password-1"


def hide(client, h, png, msg="meet at dawn ☀", pw=PW, name="photo.png"):
    return client.post("/api/steganography/hide", headers=h, files={"image": (name, png, "image/png")}, data={"message": msg, "password": pw})


def extract(client, h, png, pw=PW):
    return client.post("/api/steganography/extract", headers=h, files={"image": ("x.png", png, "image/png")}, data={"password": pw})


def test_stego_roundtrip_and_pixels_barely_change(client):
    h = auth_header(client)
    png = make_png(80, 60)
    r = hide(client, h, png)
    assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    assert 'filename="photo_stego.png"' in r.headers["content-disposition"]
    before, after = np.array(Image.open(BytesIO(png))), np.array(Image.open(BytesIO(r.content)))
    assert before.shape == after.shape
    assert np.abs(before.astype(int) - after.astype(int)).max() <= 1  # only the last bit may change
    out = extract(client, h, r.content)
    assert out.status_code == 200 and out.json()["message"] == "meet at dawn ☀"


def test_stego_keeps_alpha_channel(client):
    h = auth_header(client)
    png = make_png(50, 50, "RGBA")
    stego = hide(client, h, png).content
    a, b = np.array(Image.open(BytesIO(png))), np.array(Image.open(BytesIO(stego)))
    assert (a[..., 3] == b[..., 3]).all()
    assert extract(client, h, stego).json()["message"] == "meet at dawn ☀"


def test_stego_wrong_password_and_clean_image(client):
    h = auth_header(client)
    stego = hide(client, h, make_png()).content
    bad = extract(client, h, stego, pw="another-password")
    assert bad.status_code == 400 and "password is wrong" in bad.json()["detail"]
    clean = extract(client, h, make_png())
    assert clean.status_code == 400 and "No CipherVault hidden message" in clean.json()["detail"]


def test_stego_capacity_is_exact(client):
    h = auth_header(client)
    w = hh = 40
    cap = stego_service.capacity_bytes(w, hh)  # 600 bytes
    fits = "a" * (cap - stego_service.FIXED_OVERHEAD)
    png = make_png(w, hh)
    ok = hide(client, h, png, msg=fits)
    assert ok.status_code == 200 and extract(client, h, ok.content).json()["message"] == fits
    too_big = hide(client, h, png, msg=fits + "a")
    assert too_big.status_code == 400 and "does not fit" in too_big.json()["detail"]


def test_stego_rejects_non_png_and_garbage(client):
    h = auth_header(client)
    jpg = BytesIO()
    Image.fromarray(np.zeros((20, 20, 3), "uint8")).save(jpg, format="JPEG")
    r = client.post("/api/steganography/hide", headers=h, files={"image": ("a.png", jpg.getvalue(), "image/png")}, data={"message": "x", "password": PW})
    assert r.status_code == 400 and "Unsupported image type" in r.json()["detail"]  # real format checked, not the name
    r = client.post("/api/steganography/hide", headers=h, files={"image": ("a.png", b"not an image", "image/png")}, data={"message": "x", "password": PW})
    assert r.status_code == 400 and "not a valid image" in r.json()["detail"]
    r = client.post("/api/steganography/hide", headers=h, files={"image": ("a.png", b"", "image/png")}, data={"message": "x", "password": PW})
    assert r.status_code == 400


def test_stego_requires_login_and_logs_history(client, db):
    assert client.post("/api/steganography/extract", files={"image": ("a.png", make_png(), "image/png")}, data={"password": PW}).status_code == 401
    h = auth_header(client)
    stego = hide(client, h, make_png()).content
    extract(client, h, stego)
    extract(client, h, stego, pw="wrong-wrong-wrong")
    rows = db.query(ImageHistory).all()
    assert sorted((r.operation, r.status) for r in rows) == [("image_encode", "success"), ("image_extract", "failed"), ("image_extract", "success")]
    assert all("meet at dawn" not in str(r.details) for r in rows)
    s = client.get("/api/dashboard/stats", headers=h).json()
    assert s["overview"]["image_encode"] == 1 and s["overview"]["image_extract"] == 1 and s["total_images_processed"] == 2


def test_frontend_capacity_formula_matches_backend():
    # frontend/src/utils/stego.ts: 3 bits per pixel, 53 bytes overhead
    assert stego_service.BITS_PER_PIXEL == 3 and stego_service.FIXED_OVERHEAD == 53


# ---- whole image encryption -------------------------------------------------
def test_image_encrypt_decrypt_roundtrip_is_byte_identical(client):
    h = auth_header(client)
    png = make_png(70, 50)
    e = client.post("/api/encryption/image/encrypt", headers=h, files={"file": ("holiday.png", png, "image/png")}, data={"password": "image-pass-123"})
    assert e.status_code == 200 and 'filename="holiday.cvault"' in e.headers["content-disposition"]
    assert png[:8] not in e.content and b"holiday" not in e.content  # content and name are hidden
    d = client.post("/api/encryption/image/decrypt", headers=h, files={"file": ("holiday.cvault", e.content, "application/octet-stream")}, data={"password": "image-pass-123"})
    assert d.status_code == 200 and d.content == png
    assert 'filename="holiday.png"' in d.headers["content-disposition"] and d.headers["content-type"] == "image/png"


def test_image_decrypt_failures(client):
    h = auth_header(client)
    e = client.post("/api/encryption/image/encrypt", headers=h, files={"file": ("a.png", make_png(), "image/png")}, data={"password": "image-pass-123"}).content
    wrong = client.post("/api/encryption/image/decrypt", headers=h, files={"file": ("a.cvault", e, "application/octet-stream")}, data={"password": "bad-password-1"})
    assert wrong.status_code == 400
    tampered = bytearray(e)
    tampered[100] ^= 0xFF
    assert client.post("/api/encryption/image/decrypt", headers=h, files={"file": ("a.cvault", bytes(tampered), "x/y")}, data={"password": "image-pass-123"}).status_code == 400
    assert client.post("/api/encryption/image/decrypt", headers=h, files={"file": ("a.cvault", b"hello", "x/y")}, data={"password": "image-pass-123"}).status_code == 400


def test_image_encrypt_rejects_non_images_and_short_passwords(client):
    h = auth_header(client)
    r = client.post("/api/encryption/image/encrypt", headers=h, files={"file": ("a.png", b"%PDF-1.4 fake", "image/png")}, data={"password": "image-pass-123"})
    assert r.status_code == 400
    r = client.post("/api/encryption/image/encrypt", headers=h, files={"file": ("a.png", make_png(), "image/png")}, data={"password": "short"})
    assert r.status_code == 422


def test_upload_size_limit(client, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "MAX_UPLOAD_MB", 1)
    h = auth_header(client)
    r = client.post("/api/encryption/image/encrypt", headers=h, files={"file": ("a.png", b"0" * (1024 * 1024 + 5), "image/png")}, data={"password": "image-pass-123"})
    assert r.status_code == 413
