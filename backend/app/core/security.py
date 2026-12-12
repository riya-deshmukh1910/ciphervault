"""Password hashing (Argon2id) and JWT creation/verification.

We use well-reviewed libraries (argon2-cffi, PyJWT) — no homemade cryptography.
"""

from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import get_settings

# argon2-cffi's PasswordHasher uses Argon2id by default, with the RFC 9106
# "low memory" profile (time cost 3, 64 MiB memory, parallelism 4).
_hasher = PasswordHasher()

# A real hash of a throw-away value. Verifying against it when an email is unknown makes
# "unknown user" and "wrong password" take about the same time (prevents user enumeration).
_DUMMY_HASH = _hasher.hash("ciphervault-dummy-password-for-timing")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def password_needs_rehash(password_hash: str) -> bool:
    return _hasher.check_needs_rehash(password_hash)


def burn_dummy_verification(password: str) -> None:
    """Spend the same time as a real password check (used when the user does not exist)."""
    verify_password(password, _DUMMY_HASH)


# ---- JWT ------------------------------------------------------------------
class TokenError(Exception):
    """Raised when a token is missing, malformed, expired or has a bad signature."""


def create_access_token(user_id: str) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        "typ": "access",
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> str:
    """Return the user id (`sub`) from a valid access token, or raise TokenError."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],  # pin the algorithm: never trust the token header
            options={"require": ["exp", "sub", "iat"]},
        )
    except jwt.PyJWTError as exc:
        raise TokenError("Invalid or expired token") from exc
    if payload.get("typ") != "access" or not isinstance(payload.get("sub"), str):
        raise TokenError("Invalid token")
    return payload["sub"]
