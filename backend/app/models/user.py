import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Index, String, Uuid, func, true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

if TYPE_CHECKING:
    from app.models.history import EncryptionHistory, ImageHistory
    from app.models.report import SecurityReport
    from app.models.sharing import SharedFile


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    # Emails are stored lower-cased, so this unique index is case-insensitive in practice.
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    username: Mapped[str] = mapped_column(String(30))
    # Argon2id hash string. The plaintext password is never stored.
    password_hash: Mapped[str] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    encryption_history: Mapped[list["EncryptionHistory"]] = relationship(back_populates="user", cascade="all, delete-orphan", passive_deletes=True)
    image_history: Mapped[list["ImageHistory"]] = relationship(back_populates="user", cascade="all, delete-orphan", passive_deletes=True)
    shared_files: Mapped[list["SharedFile"]] = relationship(back_populates="user", cascade="all, delete-orphan", passive_deletes=True)
    security_reports: Mapped[list["SecurityReport"]] = relationship(back_populates="user", cascade="all, delete-orphan", passive_deletes=True)


# Usernames are unique regardless of upper/lower case ("Riya" and "riya" clash).
Index("uq_users_username_lower", func.lower(User.username), unique=True)
