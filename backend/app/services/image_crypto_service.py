"""Encrypt a whole image file into a .cvault file (and back).

Plaintext inside the encryption = name_length(2) | original file name | original file bytes
so the file name is hidden too and the original name is restored on decryption.
"""

import struct

from app.core import crypto
from app.core.errors import OperationError
from app.services.image_utils import ALLOWED_FORMATS, MIME, open_image
from app.utils.files import safe_file_name


def encrypt_image(data: bytes, original_name: str | None, password: str) -> tuple[bytes, str]:
    open_image(data, ALLOWED_FORMATS)  # must be a real image
    name = (safe_file_name(original_name) or "image").encode("utf-8")[:255]
    plaintext = struct.pack(">H", len(name)) + name + data
    blob = crypto.encrypt(plaintext, password, crypto.MAGIC_FILE)
    stem = name.decode("utf-8", "ignore").rsplit(".", 1)[0] or "image"
    return blob, f"{stem}.cvault"


def decrypt_image(blob: bytes, password: str) -> tuple[bytes, str, str]:
    """Returns (image bytes, original file name, mime type)."""
    try:
        plaintext = crypto.decrypt(blob, password, crypto.MAGIC_FILE)
        (n,) = struct.unpack(">H", plaintext[:2])
        name = plaintext[2 : 2 + n].decode("utf-8")
        data = plaintext[2 + n :]
    except (crypto.DecryptionError, struct.error, UnicodeDecodeError):
        raise OperationError("Decryption failed. The password is wrong, or this is not a valid .cvault file.") from None
    try:
        fmt = open_image(data).format
    except OperationError:
        fmt = None
    return data, safe_file_name(name) or "image", MIME.get(fmt or "", "application/octet-stream")
