import hashlib
from io import BytesIO

import numpy as np
import pytest
from PIL import Image, PngImagePlugin

from app.models import SecurityReport
from app.services.analyzer_service import chi_square_p
from tests.conftest import auth_header, make_png


def scan(client, h, data, name="img.png", **form):
    return client.post("/api/analyzer/scan", headers=h, files={"image": (name, data, "application/octet-stream")}, data=form)


def names(report):
    return {i["name"] for i in report["indicators"]}


def test_chi_square_matches_textbook_values():
    assert chi_square_p(3.841, 1) == pytest.approx(0.05, abs=1e-3)
    assert chi_square_p(18.307, 10) == pytest.approx(0.05, abs=1e-3)
    assert chi_square_p(124.342, 100) == pytest.approx(0.05, abs=2e-3)
    assert chi_square_p(0.0, 50) == pytest.approx(1.0)
    assert chi_square_p(1000, 10) < 1e-6


def test_clean_image_has_no_indicators_and_correct_hash(client):
    h = auth_header(client)
    png = make_png(200, 200)
    r = scan(client, h, png)
    assert r.status_code == 200
    rep = r.json()
    assert rep["sha256"] == hashlib.sha256(png).hexdigest()
    assert (rep["format"], rep["width"], rep["height"], rep["size_bytes"]) == ("PNG", 200, 200, len(png))
    assert rep["verdict"] == "no_indicators" and rep["indicators"] == []
    assert [c["channel"] for c in rep["lsb_analysis"]] == ["Red", "Green", "Blue"]
    assert all(0.4 < c["ones_ratio"] < 0.6 for c in rep["lsb_analysis"])
    assert "cannot prove" in rep["summary"] and rep["integrity"]["status"] == "no_reference"


def test_detects_ciphervault_signature_from_hide_tool(client):
    h = auth_header(client)
    stego = client.post("/api/steganography/hide", headers=h, files={"image": ("a.png", make_png(120, 120), "image/png")},
                        data={"message": "hidden words", "password": "stego-password-1"}).content
    rep = scan(client, h, stego).json()
    assert "CipherVault hidden-data signature" in names(rep) and rep["verdict"] == "possible_hidden_data"


def test_detects_full_random_lsb_embedding_statistically(client):
    h = auth_header(client)
    arr = np.array(Image.open(BytesIO(make_png(220, 220))))
    rng = np.random.default_rng(7)
    arr = (arr & 0xFE) | rng.integers(0, 2, arr.shape, dtype=np.uint8)
    out = BytesIO(); Image.fromarray(arr).save(out, format="PNG")
    rep = scan(client, h, out.getvalue()).json()
    assert "LSB pairs-of-values anomaly" in names(rep) and rep["verdict"] == "possible_hidden_data"


def test_detects_appended_data_and_big_text_chunk(client):
    h = auth_header(client)
    rep = scan(client, h, make_png() + b"PK\x03\x04" + b"x" * 500).json()
    ind = {i["name"]: i for i in rep["indicators"]}
    assert ind["Data after end of image"]["severity"] == "high" and rep["verdict"] == "possible_hidden_data"

    info = PngImagePlugin.PngInfo(); info.add_text("Comment", "A" * 3000)
    out = BytesIO(); Image.open(BytesIO(make_png())).save(out, format="PNG", pnginfo=info)
    rep = scan(client, h, out.getvalue()).json()
    assert "Large text chunk" in names(rep) and rep["verdict"] == "possible_hidden_data"
    assert len(rep["metadata"]["Text: Comment"]) <= 201  # long values are truncated in the report


def test_jpeg_exif_gps_and_lossy_note(client):
    h = auth_header(client)
    exif = Image.Exif(); exif[0x010F] = "ACME"; exif[0x0110] = "Cam-1"
    gps = exif.get_ifd(0x8825); gps[1] = "N"; gps[2] = (28.0, 36.0, 0.0)
    out = BytesIO(); Image.open(BytesIO(make_png(64, 64))).convert("RGB").save(out, format="JPEG", exif=exif)
    rep = scan(client, h, out.getvalue(), name="photo.jpg").json()
    assert rep["format"] == "JPEG" and rep["metadata"]["Make"] == "ACME" and rep["metadata"]["Model"] == "Cam-1"
    assert {"GPS location in metadata", "LSB analysis limited"} <= names(rep)
    assert rep["lsb_analysis"] == [] and rep["verdict"] == "no_indicators"  # info-only findings don't raise the verdict


def test_extension_mismatch(client):
    h = auth_header(client)
    out = BytesIO(); Image.new("RGB", (30, 30), "red").save(out, format="JPEG")
    assert "File type mismatch" in names(scan(client, h, out.getvalue(), name="pretend.png").json())


def test_integrity_check(client):
    h = auth_header(client)
    png = make_png()
    good = hashlib.sha256(png).hexdigest()
    assert scan(client, h, png, trusted_hash=good.upper()).json()["integrity"]["status"] == "verified"
    bad = scan(client, h, png, trusted_hash="0" * 64).json()
    assert bad["integrity"]["status"] == "mismatch" and "Hash mismatch" in names(bad)
    assert scan(client, h, png, trusted_hash="xyz").status_code == 400


def test_rejects_non_image_and_requires_login(client):
    h = auth_header(client)
    assert scan(client, h, b"MZ not an image").status_code == 400
    assert client.post("/api/analyzer/scan", files={"image": ("a.png", make_png())}).status_code == 401


def test_report_saved_counts_on_dashboard_and_history(client, db):
    h = auth_header(client)
    scan(client, h, make_png())
    scan(client, h, make_png() + b"z" * 300)
    rows = db.query(SecurityReport).all()
    assert len(rows) == 2 and all(len(r.sha256) == 64 for r in rows)
    s = client.get("/api/dashboard/stats", headers=h).json()
    assert s["total_security_scans"] == 2 and s["overview"]["scans_flagged"] == 1
    hist = client.get("/api/history?category=analysis", headers=h).json()
    assert len(hist) == 2 and {i["operation"] for i in hist} == {"security_scan"}
    other = auth_header(client, "b@example.com", "userb")
    assert client.get("/api/history?category=analysis", headers=other).json() == []
