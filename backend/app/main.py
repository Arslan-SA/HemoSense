"""HemoSense FastAPI application."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine
from app.routers import screening, upload


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: initialise database tables on startup."""
    try:
        Base.metadata.create_all(bind=engine)
    except Exception:  # pragma: no cover - database may not be reachable yet
        # Defer to Alembic in environments where Postgres isn't available at
        # import time (e.g. during CI/test where a test engine is used).
        pass
    yield


app = FastAPI(
    title="HemoSense API",
    description="Backend for AI-assisted anaemia screening from CBC reports.",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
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
# Canonical frontend contract (frontend/src/lib/api.ts): POST /screening,
# POST /ocr/extract, GET/PATCH /cases — no /api prefix.
app.include_router(screening.canonical_router)
app.include_router(upload.ocr_router)


@app.get("/health", tags=["health"])
def health():
    """Return backend status."""
    return {
        "status": "ok",
        "service": "hemosense-backend",
        "version": "0.1.0",
    }
