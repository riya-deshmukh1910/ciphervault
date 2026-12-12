"""Reading and writing the user's activity records (history list and dashboard statistics).

Every query is filtered by `user_id`, so one user can never see another user's records.
"""

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import EncryptionHistory, ImageHistory, SecurityReport, SharedFile
from app.schemas.activity import ActivityItem, DailyActivity, DashboardStats, Overview
from app.utils.files import safe_file_name

CATEGORIES = ("text", "image", "sharing", "analysis")
HISTORY_LIMIT = 200


# ---- Writing (used by the feature modules in later phases) ------------------
def log_text_operation(db: Session, user_id: uuid.UUID, operation: str, status: str, details: str | None = None) -> EncryptionHistory:
    """Record a text encryption/decryption. `details` must never contain the message, password or key."""
    row = EncryptionHistory(user_id=user_id, operation=operation, status=status, details=details)
    db.add(row)
    db.commit()
    return row


def log_image_operation(
    db: Session,
    user_id: uuid.UUID,
    operation: str,
    status: str,
    file_name: str | None = None,
    file_size: int | None = None,
    details: str | None = None,
) -> ImageHistory:
    row = ImageHistory(
        user_id=user_id,
        operation=operation,
        status=status,
        file_name=safe_file_name(file_name),
        file_size=file_size,
        details=details,
    )
    db.add(row)
    db.commit()
    return row


# ---- Reading ------------------------------------------------------------------
def _utc(dt: datetime) -> datetime:
    """SQLite returns naive datetimes; PostgreSQL returns aware ones. Treat naive values as UTC."""
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def list_history(
    db: Session,
    user_id: uuid.UUID,
    *,
    q: str | None = None,
    category: str | None = None,
    status: str | None = None,
    limit: int = HISTORY_LIMIT,
) -> list[ActivityItem]:
    like = f"%{q.strip()}%" if q and q.strip() else None
    items: list[ActivityItem] = []

    if category in (None, "text"):
        stmt = select(EncryptionHistory).where(EncryptionHistory.user_id == user_id)
        if status:
            stmt = stmt.where(EncryptionHistory.status == status)
        if like:
            stmt = stmt.where(EncryptionHistory.details.ilike(like))
        for r in db.scalars(stmt.order_by(EncryptionHistory.created_at.desc()).limit(limit)):
            items.append(ActivityItem(id=r.id, operation=r.operation, status=r.status, details=r.details, created_at=r.created_at))

    if category in (None, "image"):
        stmt = select(ImageHistory).where(ImageHistory.user_id == user_id)
        if status:
            stmt = stmt.where(ImageHistory.status == status)
        if like:
            stmt = stmt.where(or_(ImageHistory.file_name.ilike(like), ImageHistory.details.ilike(like)))
        for r in db.scalars(stmt.order_by(ImageHistory.created_at.desc()).limit(limit)):
            items.append(
                ActivityItem(id=r.id, operation=r.operation, status=r.status, file_name=r.file_name, details=r.details, created_at=r.created_at)
            )

    # Link creation and scans are only recorded when they succeed, so "failed" matches nothing here.
    if category in (None, "sharing") and status != "failed":
        stmt = select(SharedFile).where(SharedFile.user_id == user_id)
        if like:
            stmt = stmt.where(SharedFile.file_name.ilike(like))
        for r in db.scalars(stmt.order_by(SharedFile.created_at.desc()).limit(limit)):
            kind = "One-time link" if r.one_time else "Multiple-access link"
            extra = ", password-protected" if r.password_hash else ""
            items.append(
                ActivityItem(id=r.id, operation="link_create", status="success", file_name=r.file_name, details=kind + extra, created_at=r.created_at)
            )

    if category in (None, "analysis") and status != "failed":
        stmt = select(SecurityReport).where(SecurityReport.user_id == user_id)
        if like:
            stmt = stmt.where(SecurityReport.file_name.ilike(like))
        for r in db.scalars(stmt.order_by(SecurityReport.created_at.desc()).limit(limit)):
            verdict = "Possible hidden-data indicators" if r.verdict == "possible_hidden_data" else "No suspicious indicators"
            items.append(
                ActivityItem(id=r.id, operation="security_scan", status="success", file_name=r.file_name, details=verdict, created_at=r.created_at)
            )

    items.sort(key=lambda i: _utc(i.created_at), reverse=True)
    return items[:limit]


def _count(db: Session, model, *conditions) -> int:
    return db.scalar(select(func.count()).select_from(model).where(*conditions)) or 0


def dashboard_stats(db: Session, user_id: uuid.UUID) -> DashboardStats:
    def text_ops(op: str) -> int:
        return _count(db, EncryptionHistory, EncryptionHistory.user_id == user_id, EncryptionHistory.operation == op, EncryptionHistory.status == "success")

    def image_ops(op: str) -> int:
        return _count(db, ImageHistory, ImageHistory.user_id == user_id, ImageHistory.operation == op, ImageHistory.status == "success")

    now = datetime.now(timezone.utc)
    shared = SharedFile
    # A link is "active" when it is not revoked, not expired, and still has uses left.
    active_links = _count(
        db,
        shared,
        shared.user_id == user_id,
        shared.revoked_at.is_(None),
        shared.expires_at > now,
        or_(shared.one_time.is_(False), shared.access_count < 1),
        or_(shared.max_access.is_(None), shared.access_count < shared.max_access),
    )

    overview = Overview(
        text_encrypt=text_ops("text_encrypt"),
        text_decrypt=text_ops("text_decrypt"),
        image_encode=image_ops("image_encode"),
        image_extract=image_ops("image_extract"),
        image_encrypt=image_ops("image_encrypt"),
        image_decrypt=image_ops("image_decrypt"),
        links_created=_count(db, SharedFile, SharedFile.user_id == user_id),
        links_active=active_links,
        scans_total=_count(db, SecurityReport, SecurityReport.user_id == user_id),
        scans_flagged=_count(db, SecurityReport, SecurityReport.user_id == user_id, SecurityReport.verdict == "possible_hidden_data"),
    )

    # Activity per day for the last 7 days (UTC), counting every operation across all four tables.
    today = now.date()
    start = datetime.combine(today - timedelta(days=6), datetime.min.time(), tzinfo=timezone.utc)
    counts: dict[str, int] = {(today - timedelta(days=i)).isoformat(): 0 for i in range(6, -1, -1)}
    for model in (EncryptionHistory, ImageHistory, SharedFile, SecurityReport):
        for created in db.scalars(select(model.created_at).where(model.user_id == user_id, model.created_at >= start)):
            key = _utc(created).date().isoformat()
            if key in counts:
                counts[key] += 1

    return DashboardStats(
        total_messages_encrypted=overview.text_encrypt,
        total_images_processed=overview.image_encode + overview.image_extract + overview.image_encrypt + overview.image_decrypt,
        total_links_generated=overview.links_created,
        total_security_scans=overview.scans_total,
        recent_activities=list_history(db, user_id, limit=5),
        overview=overview,
        daily_activity=[DailyActivity(date=d, count=c) for d, c in counts.items()],
    )
