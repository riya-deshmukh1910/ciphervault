"""Secure file sharing.

Security design:
  * The share token is 256 random bits. Only its SHA-256 hash is stored, so a database leak does not reveal live links.
  * Files are encrypted (AES-256-GCM, server-side key) before they reach storage; the database holds no file bytes.
  * "One-time" and "max access" limits are enforced by ONE atomic SQL UPDATE, so two simultaneous downloads can never both win.
  * A wrong password does not use up an access.
  * Every attempt on an existing link is written to access_logs.
"""

import base64
import hashlib
import logging
import os
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import OperationError
from app.core.security import hash_password, verify_password
from app.core.storage import StorageError, get_storage
from app.models import AccessLog, SharedFile, User
from app.utils.files import safe_file_name

log = logging.getLogger("ciphervault.sharing")

EXPIRY = {"1h": timedelta(hours=1), "24h": timedelta(hours=24), "7d": timedelta(days=7)}
MAX_ACCESS_LIMIT = 1000


# ---- helpers ----------------------------------------------------------------------
def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _storage_key() -> bytes:
    s = get_settings()
    if s.FILE_ENCRYPTION_KEY:
        try:
            key = base64.b64decode(s.FILE_ENCRYPTION_KEY)
        except ValueError:
            raise RuntimeError("FILE_ENCRYPTION_KEY must be base64") from None
        if len(key) != 32:
            raise RuntimeError("FILE_ENCRYPTION_KEY must decode to exactly 32 bytes")
        return key
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=b"ciphervault-file-storage-v1").derive(s.JWT_SECRET_KEY.encode())


def _seal(data: bytes, storage_key: str) -> bytes:
    nonce = os.urandom(12)
    return nonce + AESGCM(_storage_key()).encrypt(nonce, data, storage_key.encode())


def _open(blob: bytes, storage_key: str) -> bytes:
    return AESGCM(_storage_key()).decrypt(blob[:12], blob[12:], storage_key.encode())


def _utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def link_status(row: SharedFile, now: datetime | None = None) -> str:
    now = now or datetime.now(timezone.utc)
    if row.revoked_at is not None:
        return "revoked"
    if _utc(row.expires_at) <= now:
        return "expired"
    if (row.one_time and row.access_count >= 1) or (row.max_access is not None and row.access_count >= row.max_access):
        return "used"
    return "active"


def _log_access(db: Session, row: SharedFile, success: bool, reason: str, ip: str | None) -> None:
    db.add(AccessLog(shared_file_id=row.id, success=success, reason=reason, ip_address=(ip or None) and ip[:45]))
    db.commit()


def _remove_file(db: Session, row: SharedFile) -> None:
    """Delete the stored bytes (best effort — never break the user's request) and remember that we did."""
    if row.file_deleted_at is not None:
        return
    try:
        get_storage().delete(row.storage_key)
    except Exception:
        log.warning("could not delete stored file %s", row.storage_key)
        return
    row.file_deleted_at = datetime.now(timezone.utc)
    db.commit()


# ---- create / list / revoke -------------------------------------------------------
def create_share(
    db: Session,
    user: User,
    *,
    data: bytes,
    file_name: str | None,
    expiry: str,
    one_time: bool,
    max_access: int | None,
    password: str | None,
) -> tuple[SharedFile, str]:
    if expiry not in EXPIRY:
        raise OperationError("Expiry must be one of: 1h, 24h, 7d.")
    if one_time:
        max_access = None
    elif max_access is not None and not 1 <= max_access <= MAX_ACCESS_LIMIT:
        raise OperationError(f"Maximum accesses must be between 1 and {MAX_ACCESS_LIMIT}.")
    if password is not None and not 6 <= len(password) <= 128:
        raise OperationError("The link password must be 6–128 characters.")

    purge_expired(db)

    token = secrets.token_urlsafe(32)
    key = uuid.uuid4().hex
    try:
        get_storage().put(key, _seal(data, key))
    except StorageError:
        raise OperationError("The file could not be stored right now. Please try again.", 503) from None

    row = SharedFile(
        user_id=user.id,
        file_name=safe_file_name(file_name) or "shared-file",
        storage_key=key,
        size_bytes=len(data),
        token_hash=hash_token(token),
        password_hash=hash_password(password) if password else None,
        one_time=one_time,
        max_access=max_access,
        expires_at=datetime.now(timezone.utc) + EXPIRY[expiry],
    )
    try:
        db.add(row)
        db.commit()
    except Exception:
        db.rollback()
        try:
            get_storage().delete(key)
        except Exception:
            pass
        raise
    db.refresh(row)
    return row, token


def list_shares(db: Session, user: User) -> list[tuple[SharedFile, str]]:
    rows = db.scalars(select(SharedFile).where(SharedFile.user_id == user.id).order_by(SharedFile.created_at.desc()).limit(200)).all()
    now = datetime.now(timezone.utc)
    return [(r, link_status(r, now)) for r in rows]


def revoke_share(db: Session, user: User, share_id: uuid.UUID) -> None:
    row = db.scalar(select(SharedFile).where(SharedFile.id == share_id, SharedFile.user_id == user.id))
    if row is None:
        raise OperationError("Link not found.", 404)
    if row.revoked_at is None:
        row.revoked_at = datetime.now(timezone.utc)
        db.commit()
    _remove_file(db, row)


def purge_expired(db: Session, batch: int = 25) -> int:
    """Remove stored bytes of expired links (the metadata row stays for history). Runs opportunistically."""
    now = datetime.now(timezone.utc)
    rows = db.scalars(select(SharedFile).where(SharedFile.expires_at <= now, SharedFile.file_deleted_at.is_(None)).limit(batch)).all()
    for r in rows:
        _remove_file(db, r)
    return len(rows)


# ---- access (public) --------------------------------------------------------------
def access_share(db: Session, token: str, password: str | None, ip: str | None) -> tuple[bytes, str]:
    row = db.scalar(select(SharedFile).where(SharedFile.token_hash == hash_token(token)))
    if row is None:
        raise OperationError("This link is not valid.", 404)

    state = link_status(row)
    if state != "active":
        _log_access(db, row, False, state, ip)
        msg = {
            "revoked": "This link was revoked by its owner.",
            "expired": "This link has expired.",
            "used": "This link has already been used the maximum number of times.",
        }[state]
        raise OperationError(msg, 410)

    if row.password_hash:
        if not password:
            _log_access(db, row, False, "password_required", ip)
            raise OperationError("This link is password protected. Enter the password to continue.", 403)
        if not verify_password(password, row.password_hash):
            _log_access(db, row, False, "wrong_password", ip)
            raise OperationError("Incorrect password.", 403)

    # Atomic claim: the database itself decides whether this download is still allowed.
    now = datetime.now(timezone.utc)
    S = SharedFile
    claim = db.execute(
        update(S)
        .where(
            S.id == row.id,
            S.revoked_at.is_(None),
            S.expires_at > now,
            S.access_count < 1 if row.one_time else S.access_count >= 0,
            (S.max_access.is_(None)) | (S.access_count < S.max_access),
        )
        .values(access_count=S.access_count + 1)
        .execution_options(synchronize_session=False)  # let the DATABASE decide, not a Python re-check
    )
    db.commit()
    if claim.rowcount != 1:
        _log_access(db, row, False, "limit_reached", ip)
        raise OperationError("This link is no longer available.", 410)

    try:
        data = _open(get_storage().get(row.storage_key), row.storage_key)
    except Exception:
        # Could not deliver the file: give the access back so the recipient can try again.
        db.execute(update(S).where(S.id == row.id).values(access_count=S.access_count - 1).execution_options(synchronize_session=False))
        db.commit()
        _log_access(db, row, False, "storage_error", ip)
        raise OperationError("The file could not be retrieved right now. Please try again.", 503) from None

    db.refresh(row)
    _log_access(db, row, True, "ok", ip)
    if link_status(row) == "used":
        _remove_file(db, row)  # nothing can open it again, so remove the stored bytes
    return data, row.file_name
