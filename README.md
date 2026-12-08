# FinSight AI 2.0 — Explainable Credit Risk & Early Delinquency Intelligence Platform

**Tagline:** *From borrower data to explainable risk insights.*

FinSight AI 2.0 is a full-stack, authenticated, database-backed Data Science & Explainable AI (XAI) platform for credit delinquency risk estimation, local/global explainability, behavioral segmentation, fairness auditing, drift monitoring, and human-reviewed early interventions.

**Zero Dummy Data Policy:** FinSight AI 2.0 ships with no pre-seeded fake borrowers or hardcoded dashboard metrics. Users create an account, sign in, upload their own CSV/Excel datasets (such as Kaggle *Give Me Some Credit*), train models directly on their data, and persist every record in PostgreSQL/SQLite.

## Key Capabilities
- **Authentication & User-Scoped Workspaces:** PBKDF2-HMAC-SHA256 password hashing, HS256 JWT sessions, Sign Up / Sign In / Sign Out, and per-user data isolation (`backend/app/api/auth.py`).
- **Data Ingestion, Quality & Live EDA:** Safe CSV/XLSX upload, SHA-256 fingerprinting, schema/bounds/duplicate/infinite-value validation (`ml/validation/validator.py`), and dynamic statistical EDA (`ml/data/eda_runner.py`).
- **Leakage-Free Preprocessing & Feature Engineering:** Scikit-learn `Pipeline` + `ColumnTransformer` fitted strictly on training folds (`ml/preprocessing/pipeline.py`, `ml/features/feature_engineering.py`).
- **In-App Multi-Model Benchmarking & Calibration:** Benchmarks `DummyClassifier`, `LogisticRegression` (balanced & SMOTE), `DecisionTree`, `RandomForest`, `HistGradientBoosting` (and `XGBoost` if installed) with Isotonic/Sigmoid probability calibration and illustrative business-cost threshold optimization (`ml/training/train_pipeline.py`).
- **Explainable AI, Segmentation & Fairness:** Local/global feature contributions (`ml/explainability/shap_explainer.py`), K-Means behavioral clustering (`ml/segmentation/kmeans_segmenter.py`), age-band fairness audit (`ml/fairness/fairness_audit.py`), and PSI/KS drift monitoring (`ml/monitoring/drift.py`).
- **Modern Fintech Dashboard UI:** Clean light architectural slate-grid canvas with Deep Navy sidebar, Recharts visualizations, live model training controls, borrower scoring form, What-If simulator, early intervention queue, and audit trail (`frontend/`).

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
Open `http://localhost:3000`, register an account at `/register`, upload your CSV/Excel dataset (e.g. `cs-training.csv`), and click **Train Models** on the Models page.

### 3. Automated Test Suite
```powershell
cd FINSIGHT
python -m pytest -v
```
*(All tests run in isolated temporary directories and temporary databases without leaving dummy files in the workspace.)*

### 4. Docker Compose (PostgreSQL + Backend + Frontend)
```powershell
cd FINSIGHT
docker compose up --build
```

## Documentation
- [Product Requirements Document (PRD)](docs/PRD.md)
- [Technical Requirements Document (TRD)](docs/TRD.md)
- [Complete Project Workflow](docs/PROJECT_WORKFLOW.md)
- [Dataset Sources](docs/dataset_sources.md) & [Data Dictionary](docs/data_dictionary.md)
- [Model Card Template & Limitations](docs/model_card.md) & [Competitor Analysis](docs/competitor_analysis.md)
