"""Authentication endpoints with separate authorization passcodes for Manager & Data Scientist."""

from __future__ import annotations

import hmac
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from backend.app.db.models import AuditLogRecord, UserRecord
from backend.app.db.session import get_db
from backend.app.schemas.api import LoginRequest, RegisterRequest, TokenResponse, UserOut

router = APIRouter(prefix=f"{settings.api_v1_prefix}/auth", tags=["Authentication"])
ALLOWED_ROLES = {"Risk Analyst", "Data Scientist", "Manager"}


def _verify_role_passcode(role: str, provided_passcode: str | None) -> None:
    """Require a separate secret passcode for privileged Manager & Data Scientist roles."""
    if role == "Manager":
        expected = settings.role_passcode_manager
        if not provided_passcode or not hmac.compare_digest(provided_passcode.strip(), expected):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Manager access requires the separate Manager authorization passcode.",
            )
    elif role == "Data Scientist":
        expected = settings.role_passcode_data_scientist
        if not provided_passcode or not hmac.compare_digest(provided_passcode.strip(), expected):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Data Scientist access requires the separate Data Scientist authorization passcode.",
            )


def _to_user_out(user: UserRecord) -> UserOut:
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        organization=user.organization,
        role=user.role,
        created_at=user.created_at.isoformat(),
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    normalized_email = payload.email.strip().lower()
    if "@" not in normalized_email or "." not in normalized_email.split("@")[-1]:
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")

    chosen_role = payload.role.strip() or "Risk Analyst"
    if chosen_role not in ALLOWED_ROLES:
        raise HTTPException(status_code=422, detail=f"Role must be one of: {sorted(ALLOWED_ROLES)}")

    # Enforce separate passcode when registering as Manager or Data Scientist
    _verify_role_passcode(chosen_role, payload.role_passcode)

    existing = db.scalar(select(UserRecord).where(UserRecord.email == normalized_email))
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = UserRecord(
        full_name=payload.full_name.strip(),
        email=normalized_email,
        organization=payload.organization.strip() or "Independent",
        role=chosen_role,
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    db.add(
        AuditLogRecord(
            user_id=user.id,
            action="USER_REGISTERED",
            resource_type="user",
            resource_id=str(user.id),
            details=f"Account created for {user.email} ({user.role})",
        )
    )
    db.commit()

    token = create_access_token(user.id, user.email, user.role)
    return TokenResponse(access_token=token, user=_to_user_out(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(UserRecord).where(UserRecord.email == normalized_email))
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account has been deactivated.")

    # Enforce separate role passcode at login too for Manager and Data Scientist accounts
    _verify_role_passcode(user.role, payload.role_passcode)

    db.add(
        AuditLogRecord(
            user_id=user.id,
            action="USER_LOGIN",
            resource_type="user",
            resource_id=str(user.id),
            details=f"Authenticated session started for {user.email} ({user.role})",
        )
    )
    db.commit()

    token = create_access_token(user.id, user.email, user.role)
    return TokenResponse(access_token=token, user=_to_user_out(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: UserRecord = Depends(get_current_user)) -> UserOut:
    return _to_user_out(current_user)
