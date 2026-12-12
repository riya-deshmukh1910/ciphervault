import uuid
from datetime import datetime

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Uuid, false, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.user import User


class SharedFile(Base):
    """Metadata for a shared (already encrypted) file.

    The file itself lives in private object storage (added in Phase 6) — never in PostgreSQL.
    The sharing token is random; only its SHA-256 hash is stored here.
    """

    __tablename__ = "shared_files"
    __table_args__ = (
        CheckConstraint("access_count >= 0", name="access_count_non_negative"),
        CheckConstraint("max_access IS NULL OR max_access >= 1", name="max_access_positive"),
        CheckConstraint("size_bytes >= 0", name="size_non_negative"),
        Index("ix_shared_files_user_created", "user_id", "created_at"),
        Index("ix_shared_files_expires_at", "expires_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    file_name: Mapped[str] = mapped_column(String(255))
    # Where the encrypted bytes are kept in object storage.
    storage_key: Mapped[str] = mapped_column(String(512), unique=True)
    size_bytes: Mapped[int] = mapped_column(BigInteger)
    # SHA-256 (hex) of the random token. Looked up by hash, so a database leak does not expose live links.
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    # Optional Argon2id hash of an access password.
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    one_time: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    max_access: Mapped[int | None] = mapped_column(Integer, nullable=True)
    access_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Set when the stored bytes were removed (revoked, used up or expired). The metadata row stays for history.
    file_deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship(back_populates="shared_files")
    access_logs: Mapped[list["AccessLog"]] = relationship(back_populates="shared_file", cascade="all, delete-orphan", passive_deletes=True)


class AccessLog(Base):
    """One row per attempt to open a shared link (successful or not)."""

    __tablename__ = "access_logs"
    __table_args__ = (Index("ix_access_logs_file_time", "shared_file_id", "accessed_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    shared_file_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("shared_files.id", ondelete="CASCADE"))
    accessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    success: Mapped[bool] = mapped_column(Boolean)
    # e.g. "ok", "expired", "revoked", "wrong_password", "limit_reached"
    reason: Mapped[str] = mapped_column(String(32))
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)

    shared_file: Mapped[SharedFile] = relationship(back_populates="access_logs")
