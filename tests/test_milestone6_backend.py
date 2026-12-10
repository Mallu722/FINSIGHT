"""Milestone 6 & RBAC end-to-end backend tests (separate role passcodes, permissions, org workspace, upload, training, scoring, governance)."""

from __future__ import annotations

from pathlib import Path
import httpx
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import Settings, settings
from backend.app.db.models import Base
from backend.app.db.session import get_db
from backend.app.main import app
from tests.conftest import make_test_dataframe


def test_cloud_postgres_url_normalization() -> None:
    s1 = Settings(database_url="postgres://user:pw@host:5432/db")
    s2 = Settings(database_url="postgresql://user:pw@host:5432/db")
    assert s1.database_url == "postgresql+psycopg://user:pw@host:5432/db"
    assert s2.database_url == "postgresql+psycopg://user:pw@host:5432/db"


@pytest.mark.asyncio
async def test_full_rbac_multi_role_e2e_flow(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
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
            # 0. Root database readiness health check
            hlth = await client.get("/health")
            assert hlth.status_code == 200
            assert hlth.json()["database"] == "connected"

            # 1. Unauthenticated protected route must reject with 401
            unauth = await client.get("/api/v1/overview")
            assert unauth.status_code == 401

            # 2. Privilege escalation protection: registering Manager or Data Scientist without separate passcode fails (403)
            bad_mgr_reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Unauthorized User",
                    "email": "badmgr@finsight.test",
                    "password": "StrongPassword123!",
                    "organization": "FinSight Labs",
                    "role": "Manager",
                    "role_passcode": "WRONG-PASS",
                },
            )
            assert bad_mgr_reg.status_code == 403

            bad_ds_reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Unauthorized DS",
                    "email": "badds@finsight.test",
                    "password": "StrongPassword123!",
                    "organization": "FinSight Labs",
                    "role": "Data Scientist",
                },
            )
            assert bad_ds_reg.status_code == 403

            # 3. Register all 3 real roles under the same organization ("FinSight Labs")
            reg_analyst = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Asha Analyst",
                    "email": "analyst@finsight.test",
                    "password": "StrongPassword123!",
                    "organization": "FinSight Labs",
                    "role": "Risk Analyst",
                },
            )
            assert reg_analyst.status_code == 201
            analyst_headers = {"Authorization": f"Bearer {reg_analyst.json()['access_token']}"}

            reg_ds = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Vikram Scientist",
                    "email": "ds@finsight.test",
                    "password": "StrongPassword123!",
                    "organization": "FinSight Labs",
                    "role": "Data Scientist",
                    "role_passcode": settings.role_passcode_data_scientist,
                },
            )
            assert reg_ds.status_code == 201
            ds_headers = {"Authorization": f"Bearer {reg_ds.json()['access_token']}"}

            reg_mgr = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Rajesh Manager",
                    "email": "manager@finsight.test",
                    "password": "StrongPassword123!",
                    "organization": "FinSight Labs",
                    "role": "Manager",
                    "role_passcode": settings.role_passcode_manager,
                },
            )
            assert reg_mgr.status_code == 201
            mgr_headers = {"Authorization": f"Bearer {reg_mgr.json()['access_token']}"}

            # 4. Login checks: wrong password -> 401; Manager login missing/wrong passcode -> 403; valid passes
            bad_login = await client.post(
                "/api/v1/auth/login",
                json={"email": "analyst@finsight.test", "password": "wrong"},
            )
            assert bad_login.status_code == 401

            mgr_login_no_code = await client.post(
                "/api/v1/auth/login",
                json={"email": "manager@finsight.test", "password": "StrongPassword123!"},
            )
            assert mgr_login_no_code.status_code == 403

            ds_login_wrong_code = await client.post(
                "/api/v1/auth/login",
                json={
                    "email": "ds@finsight.test",
                    "password": "StrongPassword123!",
                    "role_passcode": settings.role_passcode_manager,  # cross-role code rejected
                },
            )
            assert ds_login_wrong_code.status_code == 403

            mgr_login_ok = await client.post(
                "/api/v1/auth/login",
                json={
                    "email": "manager@finsight.test",
                    "password": "StrongPassword123!",
                    "role_passcode": settings.role_passcode_manager,
                },
            )
            assert mgr_login_ok.status_code == 200

            # 5. Clean fresh org workspace has 0 datasets, 0 customers, no trained model
            ov_empty = await client.get("/api/v1/overview", headers=analyst_headers)
            assert ov_empty.status_code == 200
            assert ov_empty.json()["role"] == "Risk Analyst"
            assert ov_empty.json()["kpis"]["total_datasets"] == 0
            assert ov_empty.json()["kpis"]["has_trained_model"] is False

            # 6. Risk Analyst cannot upload datasets directly (403)
            csv_file = tmp_path / "borrowers_batch1.csv"
            make_test_dataframe(n_samples=150, seed=42).to_csv(csv_file, index=False)
            with csv_file.open("rb") as fh:
                forbidden_up = await client.post(
                    "/api/v1/datasets/upload",
                    headers=analyst_headers,
                    files={"file": ("borrowers_batch1.csv", fh, "text/csv")},
                )
            assert forbidden_up.status_code == 403

            # Data Scientist uploads dataset
            with csv_file.open("rb") as fh:
                up = await client.post(
                    "/api/v1/datasets/upload",
                    headers=ds_headers,
                    files={"file": ("borrowers_batch1.csv", fh, "text/csv")},
                )
            assert up.status_code == 201
            ds_id = up.json()["dataset_id"]
            assert up.json()["validation"]["passed"] is True
            assert up.json()["eda"]["row_count"] == 150

            # 7. Only Data Scientist can train models; Risk Analyst & Manager get 403
            forbidden_train_analyst = await client.post(
                "/api/v1/models/train",
                headers=analyst_headers,
                json={"dataset_id": ds_id, "model_name": "UnauthorizedModel"},
            )
            assert forbidden_train_analyst.status_code == 403

            forbidden_train_mgr = await client.post(
                "/api/v1/models/train",
                headers=mgr_headers,
                json={"dataset_id": ds_id, "model_name": "UnauthorizedMgrModel"},
            )
            assert forbidden_train_mgr.status_code == 403

            tr = await client.post(
                "/api/v1/models/train",
                headers=ds_headers,
                json={"dataset_id": ds_id, "model_name": "RiskModel_Prod"},
            )
            assert tr.status_code == 201
            model_id = tr.json()["model_id"]
            assert tr.json()["version"] == "1.0.0"
            assert tr.json()["status"] == "Validated"

            # 8. Separation of duties: Data Scientist & Analyst CANNOT approve production model; Manager CAN
            ds_approve = await client.patch(
                f"/api/v1/models/{model_id}/status?status_value=Approved",
                headers=ds_headers,
            )
            assert ds_approve.status_code == 403

            analyst_approve = await client.patch(
                f"/api/v1/models/{model_id}/status?status_value=Approved",
                headers=analyst_headers,
            )
            assert analyst_approve.status_code == 403

            mgr_approve = await client.patch(
                f"/api/v1/models/{model_id}/status?status_value=Approved",
                headers=mgr_headers,
            )
            assert mgr_approve.status_code == 200
            assert mgr_approve.json()["status"] == "Approved"

            # 9. Risk Analyst scores customers, inspects explanation, and logs/updates intervention
            cust_list = await client.get("/api/v1/customers?limit=5", headers=analyst_headers)
            assert cust_list.status_code == 200
            first_cid = cust_list.json()["items"][0]["customer_id"]

            exp = await client.get(f"/api/v1/customers/{first_cid}/explanation", headers=analyst_headers)
            assert exp.status_code == 200
            assert len(exp.json()["contributions"]) == 10

            pred = await client.post(
                "/api/v1/predictions",
                headers=analyst_headers,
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

            # Data Scientist cannot mutate review queue decisions; Analyst & Manager can
            ds_inv = await client.post(
                "/api/v1/interventions",
                headers=ds_headers,
                json={"customer_id": first_cid, "proposed_action": "Should fail"},
            )
            assert ds_inv.status_code == 403

            inv = await client.post(
                "/api/v1/interventions",
                headers=analyst_headers,
                json={"customer_id": first_cid, "proposed_action": "Analyst outreach review"},
            )
            assert inv.status_code == 201
            inv_id = inv.json()["id"]

            # Data Scientist cannot approve/modify assigned customer cases; Analyst cannot self-approve final status
            ds_patch_case = await client.patch(
                f"/api/v1/interventions/{inv_id}",
                headers=ds_headers,
                json={"review_status": "Approved"},
            )
            assert ds_patch_case.status_code == 403

            analyst_self_approve = await client.patch(
                f"/api/v1/interventions/{inv_id}",
                headers=analyst_headers,
                json={"review_status": "Approved"},
            )
            assert analyst_self_approve.status_code == 403

            upd = await client.patch(
                f"/api/v1/interventions/{inv_id}",
                headers=analyst_headers,
                json={"review_status": "Awaiting Manager Approval", "outcome": "Recommended by Risk Analyst"},
            )
            assert upd.status_code == 200
            assert upd.json()["review_status"] == "Awaiting Manager Approval"

            mgr_approve_case = await client.patch(
                f"/api/v1/interventions/{inv_id}",
                headers=mgr_headers,
                json={"review_status": "Approved", "outcome": "Approved by Manager"},
            )
            assert mgr_approve_case.status_code == 200
            assert mgr_approve_case.json()["review_status"] == "Approved"

            # 10. Only Data Scientist can trigger drift checks; Analyst & Manager get 403
            forbidden_drift = await client.post(
                "/api/v1/monitoring/drift",
                headers=analyst_headers,
                json={"reference_dataset_id": ds_id, "incoming_dataset_id": ds_id},
            )
            assert forbidden_drift.status_code == 403

            drift = await client.post(
                "/api/v1/monitoring/drift",
                headers=ds_headers,
                json={"reference_dataset_id": ds_id, "incoming_dataset_id": ds_id},
            )
            assert drift.status_code == 201
            assert len(drift.json()["feature_drifts"]) == 10

            # 11. Manager & Data Scientist overview includes role-specific governance, team SLA, & SHAP importance
            mgr_ov = await client.get("/api/v1/overview", headers=mgr_headers)
            assert mgr_ov.status_code == 200
            mgr_json = mgr_ov.json()
            assert mgr_json["role"] == "Manager"
            assert mgr_json["kpis"]["model_status"] == "Approved"
            assert mgr_json["team_review_summary"]["reviewed_count"] == 1
            assert mgr_json["team_review_summary"]["approved_count"] == 1
            assert len(mgr_json["global_importance"]) > 0
            assert len(mgr_json["priority_customers"]) > 0
    finally:
        app.dependency_overrides.clear()
