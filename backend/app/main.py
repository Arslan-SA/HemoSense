"""HemoSense FastAPI application."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine
from app.routers import screening, upload

app = FastAPI(
    title="HemoSense API",
    description="Backend for AI-assisted anaemia screening from CBC reports.",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS — configured for the React frontend (Vite dev server by default).
# Add production origins via the CORS_ORIGINS env var (comma-separated).
cors_origins = [
    origin.strip()
    for origin in settings.cors_origins.split(",")
    if origin.strip()
]
if not cors_origins:
    cors_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(screening.router, prefix=settings.api_v1_str)
app.include_router(upload.router, prefix=settings.api_v1_str)


@app.get("/health", tags=["health"])
def health():
    """Return backend status."""
    return {
        "status": "ok",
        "service": "hemosense-backend",
        "version": "0.1.0",
    }


# Create tables on startup for local development. In production, manage the
# schema with Alembic migrations (`alembic upgrade head`) instead.
@app.on_event("startup")
def _init_db():
    try:
        Base.metadata.create_all(bind=engine)
    except Exception:  # pragma: no cover - database may not be reachable yet
        # Defer to Alembic in environments where Postgres isn't available at
        # import time (e.g. during CI/test where a test engine is used).
        pass
