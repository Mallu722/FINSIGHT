"""Pydantic v2 schemas for authentication, training, prediction, monitoring & interventions."""

from __future__ import annotations

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=8, max_length=128)
    organization: str = Field(default="Independent", max_length=160)
    role: str = Field(default="Risk Analyst", max_length=64)
    role_passcode: str | None = Field(default=None, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=1, max_length=128)
    role_passcode: str | None = Field(default=None, max_length=128)


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    organization: str
    role: str
    created_at: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class TrainModelRequest(BaseModel):
    dataset_id: int = Field(..., ge=1)
    model_name: str = Field(default="FinSight Risk Model", min_length=2, max_length=120)
    cost_fn: float = Field(default=10.0, gt=0.0)
    cost_fp: float = Field(default=1.0, gt=0.0)
    cost_review: float = Field(default=0.5, ge=0.0)


class DriftCheckRequest(BaseModel):
    reference_dataset_id: int = Field(..., ge=1)
    incoming_dataset_id: int = Field(..., ge=1)


class BorrowerFeatures(BaseModel):
    RevolvingUtilizationOfUnsecuredLines: float = Field(..., ge=0.0)
    age: float = Field(..., ge=18.0, le=120.0)
    NumberOfTime30_59DaysPastDueNotWorse: float = Field(..., alias="NumberOfTime30-59DaysPastDueNotWorse", ge=0.0)
    DebtRatio: float = Field(..., ge=0.0)
    MonthlyIncome: float | None = Field(default=None, ge=0.0)
    NumberOfOpenCreditLinesAndLoans: float = Field(..., ge=0.0)
    NumberOfTimes90DaysLate: float = Field(..., ge=0.0)
    NumberRealEstateLoansOrLines: float = Field(..., ge=0.0)
    NumberOfTime60_89DaysPastDueNotWorse: float = Field(..., alias="NumberOfTime60-89DaysPastDueNotWorse", ge=0.0)
    NumberOfDependents: float | None = Field(default=0.0, ge=0.0)

    model_config = {"populate_by_name": True}


class PredictionRequest(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    features: BorrowerFeatures


class PredictionResponse(BaseModel):
    prediction_id: int
    customer_id: str
    default_probability: float
    risk_band: str
    model_version: str
    predicted_at: str
    early_warning_indicators: list[str]
    disclaimer: str = (
        "Estimated probability for human decision-support only. Not an automated credit decision."
    )


class InterventionCreate(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    proposed_action: str = Field(..., min_length=3, max_length=200)
    notes: str = Field(default="", max_length=2000)


class InterventionUpdate(BaseModel):
    review_status: str | None = None
    outcome: str | None = None
    notes: str | None = None
