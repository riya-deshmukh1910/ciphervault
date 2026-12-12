import uuid
from datetime import datetime

from sqlalchemy import JSON, BigInteger, CheckConstraint, DateTime, ForeignKey, Index, String, Text, Uuid, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.user import User


class SecurityReport(Base):
    """Result of one Security Analyzer scan."""

    __tablename__ = "security_reports"
    __table_args__ = (
        CheckConstraint("verdict IN ('no_indicators', 'possible_hidden_data')", name="verdict_valid"),
        CheckConstraint("integrity_status IN ('verified', 'mismatch', 'no_reference')", name="integrity_valid"),
        CheckConstraint("length(sha256) = 64", name="sha256_length"),
        Index("ix_security_reports_user_created", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    file_name: Mapped[str] = mapped_column(String(255))
    file_size: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    sha256: Mapped[str] = mapped_column(String(64))
    verdict: Mapped[str] = mapped_column(String(32))
    integrity_status: Mapped[str] = mapped_column(String(16))
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Full report as JSON (JSONB on PostgreSQL, plain JSON elsewhere).
    report: Mapped[dict] = mapped_column(JSON().with_variant(JSONB(), "postgresql"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship(back_populates="security_reports")
