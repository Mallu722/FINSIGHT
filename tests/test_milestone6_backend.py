"""Milestone 6 end-to-end backend tests (auth, DB persistence, upload, training, scoring, drift)."""

from __future__ import annotations

from pathlib import Path
import httpx
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import settings
from backend.app.db.models import Base
from backend.app.db.session import get_db
from backend.app.main import app
from tests.conftest import make_test_dataframe


@pytest.mark.asyncio
async def test_full_real_user_e2e_flow(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    # Isolate DB, uploads, and model artifacts to tmp_path
    test_db_path = tmp_path / "test_finsight.db"
    test_engine = create_engine(f"sqlite:///{test_db_path}", connect_args={"check_same_thread": False}, future=True)
    TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine, future=True)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestSessionLocal()
        try:
            yield db
        finally:
            db.close()

    monkeypatch.setattr(settings, "uploads_dir", tmp_path / "uploads")
    monkeypatch.setattr(settings, "artifacts_dir", tmp_path / "artifacts")
    app.dependency_overrides[get_db] = override_get_db

    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            # 1. Unauthenticated protected route must reject with 401
            unauth = await client.get("/api/v1/overview")
            assert unauth.status_code == 401

            # 2. Register a real user account
            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Mallikarjun Test",
                    "email": "analyst@finsight.test",
                    "password": "StrongPassword123!",
                    "organization": "FinSight Labs",
                    "role": "Risk Analyst",
                },
            )
            assert reg.status_code == 201
            token = reg.json()["access_token"]
            headers = {"Authorization": f"Bearer {token}"}

            # 3. Login with wrong password fails; valid login succeeds
            bad_login = await client.post(
                "/api/v1/auth/login",
                json={"email": "analyst@finsight.test", "password": "wrong"},
            )
            assert bad_login.status_code == 401

            good_login = await client.post(
                "/api/v1/auth/login",
                json={"email": "analyst@finsight.test", "password": "StrongPassword123!"},
            )
            assert good_login.status_code == 200

            # 4. Clean fresh account has 0 datasets, 0 customers, no trained model
            ov_empty = await client.get("/api/v1/overview", headers=headers)
            assert ov_empty.status_code == 200
            assert ov_empty.json()["kpis"]["total_datasets"] == 0
            assert ov_empty.json()["kpis"]["total_customers"] == 0
            assert ov_empty.json()["kpis"]["has_trained_model"] is False

            # 5. Upload a real CSV dataset (written inside tmp_path for test)
            csv_file = tmp_path / "borrowers_batch1.csv"
            make_test_dataframe(n_samples=150, seed=42).to_csv(csv_file, index=False)
            with csv_file.open("rb") as fh:
                up = await client.post(
                    "/api/v1/datasets/upload",
                    headers=headers,
                    files={"file": ("borrowers_batch1.csv", fh, "text/csv")},
                )
            assert up.status_code == 201
            ds_id = up.json()["dataset_id"]
            assert up.json()["validation"]["passed"] is True
            assert up.json()["eda"]["row_count"] == 150

            # 6. Train ML models on the user's uploaded dataset
            tr = await client.post(
                "/api/v1/models/train",
                headers=headers,
                json={"dataset_id": ds_id, "model_name": "RiskModel_Prod"},
            )
            assert tr.status_code == 201
            assert tr.json()["version"] == "1.0.0"

            # 7. Score a customer & fetch local explanation
            cust_list = await client.get("/api/v1/customers?limit=5", headers=headers)
            assert cust_list.status_code == 200
            first_cid = cust_list.json()["items"][0]["customer_id"]

            exp = await client.get(f"/api/v1/customers/{first_cid}/explanation", headers=headers)
            assert exp.status_code == 200
            assert len(exp.json()["contributions"]) == 10

            pred = await client.post(
                "/api/v1/predictions",
                headers=headers,
                json={
                    "customer_id": first_cid,
                    "features": {
                        "RevolvingUtilizationOfUnsecuredLines": 0.75,
                        "age": 38,
                        "NumberOfTime30-59DaysPastDueNotWorse": 1,
                        "DebtRatio": 0.55,
                        "MonthlyIncome": 50000,
                        "NumberOfOpenCreditLinesAndLoans": 6,
                        "NumberOfTimes90DaysLate": 1,
                        "NumberRealEstateLoansOrLines": 1,
                        "NumberOfTime60-89DaysPastDueNotWorse": 0,
                        "NumberOfDependents": 2,
                    },
                },
            )
            assert pred.status_code == 201
            assert 0.0 <= pred.json()["default_probability"] <= 1.0

            # 8. Log & update an early intervention
            inv = await client.post(
                "/api/v1/interventions",
                headers=headers,
                json={"customer_id": first_cid, "proposed_action": "Analyst outreach review"},
            )
            assert inv.status_code == 201
            inv_id = inv.json()["id"]
            upd = await client.patch(
                f"/api/v1/interventions/{inv_id}",
                headers=headers,
                json={"review_status": "Reviewed", "outcome": "Completed"},
            )
            assert upd.status_code == 200
            assert upd.json()["review_status"] == "Reviewed"

            # 9. Run drift check between two uploaded datasets
            drift = await client.post(
                "/api/v1/monitoring/drift",
                headers=headers,
                json={"reference_dataset_id": ds_id, "incoming_dataset_id": ds_id},
            )
            assert drift.status_code == 201
            assert len(drift.json()["feature_drifts"]) == 10
    finally:
        app.dependency_overrides.clear()
