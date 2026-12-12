from app.core import crypto
from app.models import EncryptionHistory
from tests.conftest import auth_header

PW = "correct horse battery"
URL = "/api/encryption/text"


def enc(client, h, text="Hello, ਸਤ ਸ੍ਰੀ ਅਕਾਲ 🔐", pw=PW):
    return client.post(f"{URL}/encrypt", json={"plaintext": text, "password": pw}, headers=h)


def test_roundtrip_unicode(client):
    h = auth_header(client)
    ct = enc(client, h).json()["ciphertext"]
    r = client.post(f"{URL}/decrypt", json={"ciphertext": ct, "password": PW}, headers=h)
    assert r.status_code == 200 and r.json()["plaintext"] == "Hello, ਸਤ ਸ੍ਰੀ ਅਕਾਲ 🔐"


def test_same_input_gives_different_ciphertext_and_hides_plaintext(client):
    h = auth_header(client)
    a, b = enc(client, h).json()["ciphertext"], enc(client, h).json()["ciphertext"]
    assert a != b  # fresh random salt + nonce each time
    assert "Hello" not in a


def test_wrong_password_and_tampering_fail(client):
    h = auth_header(client)
    ct = enc(client, h).json()["ciphertext"]
    bad = client.post(f"{URL}/decrypt", json={"ciphertext": ct, "password": "wrong password"}, headers=h)
    assert bad.status_code == 400 and "failed" in bad.json()["detail"].lower()
    raw = bytearray(crypto.from_b64(ct))
    raw[-1] ^= 1  # flip one bit in the authentication tag
    t = client.post(f"{URL}/decrypt", json={"ciphertext": crypto.to_b64(bytes(raw)), "password": PW}, headers=h)
    assert t.status_code == 400
    assert client.post(f"{URL}/decrypt", json={"ciphertext": "not-valid!!", "password": PW}, headers=h).status_code == 400
    assert client.post(f"{URL}/decrypt", json={"ciphertext": "AAAA", "password": PW}, headers=h).status_code == 400


def test_whitespace_in_pasted_ciphertext_is_tolerated(client):
    h = auth_header(client)
    ct = enc(client, h).json()["ciphertext"]
    spaced = ct[:20] + "\n " + ct[20:]
    assert client.post(f"{URL}/decrypt", json={"ciphertext": spaced, "password": PW}, headers=h).status_code == 200


def test_requires_login_and_validates_input(client):
    assert client.post(f"{URL}/encrypt", json={"plaintext": "x", "password": PW}).status_code == 401
    h = auth_header(client)
    assert enc(client, h, pw="short").status_code == 422
    assert enc(client, h, text="").status_code == 422


def test_history_records_operations_but_never_the_secret(client, db):
    h = auth_header(client)
    ct = enc(client, h, text="TOP-SECRET-MESSAGE").json()["ciphertext"]
    client.post(f"{URL}/decrypt", json={"ciphertext": ct, "password": "nope-nope-nope"}, headers=h)
    client.post(f"{URL}/decrypt", json={"ciphertext": ct, "password": PW}, headers=h)
    rows = db.query(EncryptionHistory).all()
    assert sorted((r.operation, r.status) for r in rows) == [("text_decrypt", "failed"), ("text_decrypt", "success"), ("text_encrypt", "success")]
    dump = " ".join(str(r.details) for r in rows)
    assert "TOP-SECRET" not in dump and PW not in dump and ct not in dump
    stats = client.get("/api/dashboard/stats", headers=h).json()
    assert stats["total_messages_encrypted"] == 1 and stats["overview"]["text_decrypt"] == 1


def test_known_container_layout():
    blob = crypto.encrypt(b"abc", "password123", crypto.MAGIC_TEXT)
    assert blob[:4] == b"CVTX" and blob[4] == 1 and len(blob) == 5 + 16 + 12 + 3 + 16
    assert crypto.decrypt(blob, "password123", crypto.MAGIC_TEXT) == b"abc"
    # a container made for one feature cannot be opened as another
    try:
        crypto.decrypt(blob, "password123", crypto.MAGIC_FILE)
        raise AssertionError("should fail")
    except crypto.DecryptionError:
        pass
