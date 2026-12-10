"""FastAPI application entrypoint — production-ready configuration & DB healthchecks."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.app.api.auth import router as auth_router
from backend.app.api.routes import router as v1_router
from backend.app.core.config import settings
from backend.app.db.session import get_db, init_db

logging.basicConfig(level=settings.log_level)
logger = logging.getLogger("finsight")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    if settings.app_env.lower() == "production":
        if "change-in-production" in settings.secret_key:
            logger.warning("SECURITY WARNING: Default SECRET_KEY is active in production mode. Set a strong SECRET_KEY!")
        if settings.role_passcode_manager == "FINSIGHT-MGR-2026" or settings.role_passcode_data_scientist == "FINSIGHT-DS-2026":
            logger.warning("SECURITY WARNING: Default role passcodes are active in production. Override ROLE_PASSCODE_* env vars.")
    logger.info("FinSight AI backend initialized (env=%s).", settings.app_env)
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
    allow_origin_regex=settings.cors_origin_regex or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def root_health(db: Session = Depends(get_db)) -> dict[str, str]:
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        logger.error("Healthcheck database ping failed: %s", exc)
        raise HTTPException(status_code=503, detail="Database connection unavailable") from exc
    return {"status": "ok", "database": "connected", "environment": settings.app_env}


app.include_router(auth_router)
app.include_router(v1_router)
