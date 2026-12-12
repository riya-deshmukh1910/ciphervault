"""PNG least-significant-bit (LSB) steganography.

How it works: every pixel has Red, Green and Blue values (0-255). Changing the last bit of a value changes the
colour by at most 1/255 — invisible to the eye. We store our (already encrypted) message bits there.

Payload stored in the pixels:
    "CVST"(4) | version(1) | length(4) | salt(16) | nonce(12) | AES-256-GCM ciphertext + tag(16)
Overhead = 53 bytes + message size. Capacity = width * height * 3 bits.

Honest limits: LSB hiding is NOT undetectable (statistical tools can find it), and it only survives lossless PNG —
re-saving as JPEG, resizing, or uploading to services that re-compress the image destroys the message.
"""

import struct
from io import BytesIO

import numpy as np
from PIL import Image

from app.core import crypto
from app.core.errors import OperationError
from app.services.image_utils import open_image

BITS_PER_PIXEL = 3
FIXED_OVERHEAD = len(crypto.MAGIC_STEGO) + 1 + 4 + crypto.SALT_LEN + crypto.NONCE_LEN + crypto.TAG_LEN  # 53
HEADER_LEN = len(crypto.MAGIC_STEGO) + 1 + 4  # 9 bytes read first on extraction
MAX_MESSAGE_BYTES = 1_000_000


def capacity_bytes(width: int, height: int) -> int:
    return (width * height * BITS_PER_PIXEL) // 8


def _to_array(img: Image.Image) -> np.ndarray:
    has_alpha = img.mode in ("RGBA", "LA", "PA") or (img.mode == "P" and "transparency" in img.info)
    return np.array(img.convert("RGBA" if has_alpha else "RGB"), dtype=np.uint8)


def hide_message(png_bytes: bytes, message: str, password: str) -> bytes:
    img = open_image(png_bytes, {"PNG"})
    msg = message.encode("utf-8")
    if len(msg) > MAX_MESSAGE_BYTES:
        raise OperationError("The message is too long.")
    blob = crypto.encrypt(msg, password, crypto.MAGIC_STEGO)
    header_len = len(crypto.MAGIC_STEGO) + 1
    ct_len = len(blob) - header_len - crypto.SALT_LEN - crypto.NONCE_LEN
    payload = blob[:header_len] + struct.pack(">I", ct_len) + blob[header_len:]

    w, h = img.size
    cap = capacity_bytes(w, h)
    if len(payload) > cap:
        raise OperationError(
            f"This message does not fit in the image. It needs {len(payload)} bytes (message + {FIXED_OVERHEAD} bytes of "
            f"encryption overhead) but the image can hold only {cap} bytes. Use a larger image or a shorter message."
        )

    arr = _to_array(img)
    rgb = arr[..., :3].reshape(-1)
    bits = np.unpackbits(np.frombuffer(payload, dtype=np.uint8))
    rgb[: bits.size] = (rgb[: bits.size] & 0xFE) | bits
    arr[..., :3] = rgb.reshape(h, w, 3)

    out = BytesIO()
    Image.fromarray(arr).save(out, format="PNG", optimize=False)
    return out.getvalue()


def _read_bytes(rgb_flat: np.ndarray, start_byte: int, count: int) -> bytes:
    bits = rgb_flat[start_byte * 8 : (start_byte + count) * 8] & 1
    return np.packbits(bits).tobytes()


def extract_message(png_bytes: bytes, password: str) -> str:
    img = open_image(png_bytes, {"PNG"})
    w, h = img.size
    cap = capacity_bytes(w, h)
    rgb = _to_array(img)[..., :3].reshape(-1)

    not_found = OperationError("No CipherVault hidden message was found in this image.")
    if cap < HEADER_LEN:
        raise not_found
    head = _read_bytes(rgb, 0, HEADER_LEN)
    if head[:4] != crypto.MAGIC_STEGO or head[4] != crypto.VERSION:
        raise not_found
    (ct_len,) = struct.unpack(">I", head[5:9])
    total = HEADER_LEN + crypto.SALT_LEN + crypto.NONCE_LEN + ct_len
    if ct_len < crypto.TAG_LEN or total > cap:
        raise not_found

    rest = _read_bytes(rgb, HEADER_LEN, total - HEADER_LEN)
    blob = head[:5] + rest
    try:
        return crypto.decrypt(blob, password, crypto.MAGIC_STEGO).decode("utf-8")
    except (crypto.DecryptionError, UnicodeDecodeError):
        raise OperationError("Could not read the message. The password is wrong, or the image was changed after hiding.") from None
