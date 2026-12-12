from app.core import crypto
from app.core.errors import OperationError

MAX_TEXT_CHARS = 100_000


def encrypt_text(plaintext: str, password: str) -> str:
    blob = crypto.encrypt(plaintext.encode("utf-8"), password, crypto.MAGIC_TEXT)
    return crypto.to_b64(blob)


def decrypt_text(ciphertext: str, password: str) -> str:
    try:
        data = crypto.decrypt(crypto.from_b64(ciphertext), password, crypto.MAGIC_TEXT)
        return data.decode("utf-8")
    except (crypto.DecryptionError, UnicodeDecodeError):
        raise OperationError("Decryption failed. The password is wrong, or the text was changed or is incomplete.") from None
