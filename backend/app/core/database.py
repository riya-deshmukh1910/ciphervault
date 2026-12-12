"""Database engine, session factory and the `get_db` FastAPI dependency."""

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings


def build_engine(url: str | None = None) -> Engine:
    settings = get_settings()
    database_url = url or settings.DATABASE_URL

    if database_url.startswith("sqlite"):
        # Only used by quick local experiments; tests build their own engine.
        return create_engine(database_url, connect_args={"check_same_thread": False})

    return create_engine(
        database_url,
        # Check a connection is alive before using it (cloud databases close idle connections).
        pool_pre_ping=True,
        # Small pool: Render's free tier and Supabase's pooler both have limited connections.
        pool_size=5,
        max_overflow=5,
        # Replace connections after 5 minutes so we never reuse one the server already dropped.
        pool_recycle=300,
        # Required when connecting through Supabase's *transaction* pooler (port 6543), which
        # does not support prepared statements. Harmless for direct/session connections.
        connect_args={"prepare_threshold": None},
    )


engine = build_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    """Give each request its own database session and always close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
