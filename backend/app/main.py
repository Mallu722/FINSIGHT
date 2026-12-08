"""FastAPI application entrypoint — zero dummy data, database-backed multi-user platform."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.api.auth import router as auth_router
from backend.app.api.routes import router as v1_router
from backend.app.core.config import settings
from backend.app.db.session import init_db

logging.basicConfig(level=settings.log_level)
logger = logging.getLogger("finsight")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    logger.info("FinSight AI backend initialized (clean DB, zero pre-seeded dummy data).")
    yield


app = FastAPI(
    title=settings.app_name,
    version="2.0.0",
    description="Explainable Credit Risk, Loan Delinquency Prediction & Early Intervention API",
    lifespan=lifespan,
)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def root_health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(auth_router)
app.include_router(v1_router)
