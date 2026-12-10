# FinSight AI 2.0 — Explainable Credit Risk & Early Delinquency Intelligence Platform

**Tagline:** *From borrower data to explainable risk insights.*

FinSight AI 2.0 is a full-stack, role-authenticated Data Science & Explainable AI (XAI) platform for credit delinquency risk estimation, local/global explainability, K-Means segmentation, fairness auditing, drift monitoring, and two-step human review governance.

## Key Capabilities
- **Role-Based Access Control (RBAC) & Role Passcodes:** PBKDF2-HMAC-SHA256 password hashing, HS256 JWT sessions, open `Risk Analyst` onboarding, plus separate server-verified authorization passcodes for `Data Scientist` and `Manager` roles (`backend/app/api/auth.py`).
- **Three Distinct Role Dashboards:**
  - **Risk Analyst:** Priority high-risk borrower queue, plain-English risk reasons, What-If simulation, and case submission (`Awaiting Manager Approval`).
  - **Data Scientist:** Multi-algorithm ROC benchmarking, Global Top Risk Drivers, dataset health diagnostics, model training, and PSI drift checks.
  - **Manager:** Challenger model sign-off (`Approved` / `Archived`), customer review case approval (`Approve Case` / `Send Back`), team SLA workload metrics, age-band fairness audit, and compliance audit log.
- **Data Ingestion, Quality & Live EDA:** Safe CSV/XLSX upload, SHA-256 fingerprinting, schema/bounds/duplicate/infinite-value validation (`ml/validation/validator.py`), and statistical EDA (`ml/data/eda_runner.py`).
- **Leakage-Free ML & XAI Pipeline:** Scikit-learn `Pipeline` + `ColumnTransformer`, calibrated classifiers, cost-sensitive thresholding (`ml/training/train_pipeline.py`), SHAP/baseline attribution (`ml/explainability/shap_explainer.py`), K-Means clustering (`ml/segmentation/kmeans_segmenter.py`), fairness audit (`ml/fairness/fairness_audit.py`), and PSI/KS drift checks (`ml/monitoring/drift.py`).

## Quickstart (Local Development)

### 1. Backend API (FastAPI + SQLAlchemy)
```powershell
cd FINSIGHT
uvicorn backend.app.main:app --reload --port 8000
```
API Swagger docs: `http://localhost:8000/docs`

### 2. Frontend Dashboard (Next.js)
```powershell
cd FINSIGHT/frontend
npm install
npm run dev
```
Open `http://localhost:3000` and create your account at `/register`.

### 3. Production Docker Compose (PostgreSQL + Backend + Standalone Frontend)
```powershell
cd FINSIGHT
cp .env.example .env
docker compose up --build -d
```
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for cloud deployment instructions (`Render` Blueprint via `render.yaml`, Vercel + Render split hosting, and production security checklist).

### 4. Automated Test Suite
```powershell
cd FINSIGHT
python -m pytest -v
```

## Documentation
- [Production Deployment Guide](docs/DEPLOYMENT.md)
- [Product Requirements Document (PRD)](docs/PRD.md)
- [Technical Requirements Document (TRD)](docs/TRD.md)
- [Complete Project Workflow](docs/PROJECT_WORKFLOW.md)
- [Dataset Sources](docs/dataset_sources.md) & [Data Dictionary](docs/data_dictionary.md)
- [Model Card Template & Limitations](docs/model_card.md) & [Competitor Analysis](docs/competitor_analysis.md)
