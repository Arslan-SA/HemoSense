"""Database connection and session management."""

from collections.abc import Generator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from app.config import settings


def _create_engine():
    """Create the SQLAlchemy engine.

    Falls back to a local SQLite file when the PostgreSQL driver
    (psycopg2) is not installed, so the app can still import and run
    (tests override this with a SQLite test engine anyway). Production
    should install psycopg2-binary and point DATABASE_URL at Postgres.
    """
    try:
        return create_engine(
            settings.database_url,
            pool_pre_ping=True,
            pool_recycle=3600,
        )
    except Exception:  # pragma: no cover - driver missing in dev/CI
        return create_engine(
            "sqlite:///./hemosense_fallback.db",
            pool_pre_ping=True,
        )


engine = _create_engine()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """Yield a SQLAlchemy session and close it after the request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


DbSession = Annotated[Session, Depends(get_db)]
