"""Per-user activity records. They never contain plaintext messages, passwords or keys."""

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, Index, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.user import User

STATUS_VALUES = ("success", "failed")
TEXT_OPERATIONS = ("text_encrypt", "text_decrypt")
IMAGE_OPERATIONS = ("image_encode", "image_extract", "image_encrypt", "image_decrypt")


def _in_list(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


class EncryptionHistory(Base):
    """Text encryption / decryption events."""

    __tablename__ = "encryption_history"
    __table_args__ = (
        CheckConstraint(_in_list("operation", TEXT_OPERATIONS), name="operation_valid"),
        CheckConstraint(_in_list("status", STATUS_VALUES), name="status_valid"),
        Index("ix_encryption_history_user_created", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    operation: Mapped[str] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(16))
    # Short, non-sensitive note such as "28 characters" or "Wrong password or modified data".
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship(back_populates="encryption_history")


class ImageHistory(Base):
    """Steganography and image encryption / decryption events."""

    __tablename__ = "image_history"
    __table_args__ = (
        CheckConstraint(_in_list("operation", IMAGE_OPERATIONS), name="operation_valid"),
        CheckConstraint(_in_list("status", STATUS_VALUES), name="status_valid"),
        CheckConstraint("file_size IS NULL OR file_size >= 0", name="file_size_non_negative"),
        Index("ix_image_history_user_created", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    operation: Mapped[str] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(16))
    file_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    file_size: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship(back_populates="image_history")
