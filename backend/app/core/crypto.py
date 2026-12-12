"""Encryption helpers: AES-256-GCM with a key derived from the user's password by Argon2id.

Nothing here is homemade cryptography — it only wires together two well-reviewed libraries:
  * argon2-cffi  -> turns a password into a 32-byte key (slow on purpose, so guessing is expensive)
  * cryptography -> AES-256-GCM (encrypts AND detects tampering through the 16-byte authentication tag)

Container layout used by text and file encryption:
    magic(4) | version(1) | salt(16) | nonce(12) | ciphertext+tag
The magic/version bytes are passed to GCM as "associated data", so changing them breaks decryption.
A fresh random salt and nonce are generated for every encryption.
"""

import base64
import binascii
import os

from argon2.low_level import Type, hash_secret_raw
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

VERSION = 1
SALT_LEN = 16
NONCE_LEN = 12
TAG_LEN = 16
KEY_LEN = 32

# Argon2id parameters (OWASP-recommended class: 64 MiB memory, 3 passes, 4 lanes).
ARGON2_TIME_COST = 3
ARGON2_MEMORY_KIB = 64 * 1024
ARGON2_PARALLELISM = 4

MAGIC_TEXT = b"CVTX"
MAGIC_FILE = b"CVLT"
MAGIC_STEGO = b"CVST"


class DecryptionError(Exception):
    """Wrong password, corrupted data, or data that was modified. We deliberately don't say which."""


def derive_key(password: str, salt: bytes) -> bytes:
    return hash_secret_raw(
        secret=password.encode("utf-8"),
        salt=salt,
        time_cost=ARGON2_TIME_COST,
        memory_cost=ARGON2_MEMORY_KIB,
        parallelism=ARGON2_PARALLELISM,
        hash_len=KEY_LEN,
        type=Type.ID,
    )


def encrypt(plaintext: bytes, password: str, magic: bytes) -> bytes:
    salt, nonce = os.urandom(SALT_LEN), os.urandom(NONCE_LEN)
    header = magic + bytes([VERSION])
    ct = AESGCM(derive_key(password, salt)).encrypt(nonce, plaintext, header)
    return header + salt + nonce + ct


def decrypt(blob: bytes, password: str, magic: bytes) -> bytes:
    min_len = len(magic) + 1 + SALT_LEN + NONCE_LEN + TAG_LEN
    if len(blob) < min_len or blob[: len(magic)] != magic or blob[len(magic)] != VERSION:
        raise DecryptionError("not a CipherVault container")
    header = blob[: len(magic) + 1]
    off = len(header)
    salt, nonce, ct = blob[off : off + SALT_LEN], blob[off + SALT_LEN : off + SALT_LEN + NONCE_LEN], blob[off + SALT_LEN + NONCE_LEN :]
    try:
        return AESGCM(derive_key(password, salt)).decrypt(nonce, ct, header)
    except InvalidTag:
        raise DecryptionError("authentication failed") from None


def to_b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def from_b64(text: str) -> bytes:
    text = "".join(text.split())  # tolerate line breaks / spaces from copy-paste
    try:
        return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    except (binascii.Error, ValueError):
        raise DecryptionError("bad encoding") from None
