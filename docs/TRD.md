# Technical Requirements Document (TRD) — FinSight AI 2.0

**Project Title:** FinSight AI — Explainable Credit Risk, Loan Default Prediction & Early Intervention Intelligence Platform  
**Repository Name:** `finsight-ai-credit-risk-intelligence`  
**Document Version:** 1.0  
**Last Updated:** 2026-12-09  

---

## 1. System Architecture & Design Principles

### 1.1 Architectural Separation of Concerns
FinSight AI 2.0 follows a modular, decoupled architecture separating 10 core responsibilities:
1. **Frontend UI** (Next.js App Router + React + TypeScript; or Streamlit for rapid DS prototyping)
2. **REST API Gateway** (FastAPI application, routing, auth, OpenAPI)
3. **Data Ingestion & Validation Layer** (file parsing, schema/quality rules, profiling)
4. **Reusable Preprocessing Pipeline** (`Scikit-learn` `Pipeline` + `ColumnTransformer`)
5. **ML Training Package** (benchmarking, CV, Optuna tuning, imbalance experiments, calibration)
6. **Inference & Explainability Services** (prediction serving, SHAP TreeExplainer/LinearExplainer, K-Means)
7. **Relational Persistence** (PostgreSQL via SQLAlchemy + Alembic migrations)
8. **Experiment Tracking & Registry** (MLflow runs, parameters, metrics, versioned artifacts)
9. **Versioned Artifact Storage** (serialized pipelines, calibrators, explainers, reports)
10. **Monitoring & Audit Services** (PSI/KS/JS drift checks, delayed-label evaluation, audit logs)

### 1.2 Architecture Flow
```text
[Public Financial Datasets / CSV & Excel Upload / Synthetic Test Data]
                                 │
                                 ▼
              [Data Ingestion & Quality Validation]
                                 │
                                 ▼
        [Preprocessing Pipeline & Feature Engineering (Train-Fit Only)]
                                 │
        ┌────────────────────────┼────────────────────────┐
        ▼                        ▼                        ▼
[EDA & Profiling]      [ML Training & Tuning]     [K-Means Segmentation]
                                 │
                                 ▼
               [Evaluation, Calibration & Fairness Audit]
                                 │
                                 ▼
              [MLflow Tracking & Versioned Model Registry]
                                 │
                                 ▼
        [FastAPI Backend (/api/v1) + PostgreSQL + SHAP Service]
                                 │
                                 ▼
       [Frontend Dashboard (Next.js / Streamlit) + Drift Monitoring]
```

### 1.3 Key Engineering Rules
- **No Synchronous Heavy Training in HTTP Requests:** Long model training jobs must run via reproducible CLI scripts or an asynchronous job workflow (`POST /api/v1/models/train` + `GET /api/v1/jobs/{job_id}`). Celery/Redis should only be introduced if durable distributed queueing is strictly required.
- **Artifact Coupling:** The backend inference service must always load the approved model artifact **together with** its matching fitted preprocessing pipeline and calibrator.
- **CPU-First Compatibility:** All core models (Logistic Regression, Decision Tree, Random Forest, XGBoost, LightGBM, K-Means) must run on CPU without requiring an NVIDIA GPU.

---

## 2. Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend (Target)** | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Recharts, React Hook Form, Zod, TanStack Query, Lucide Icons | Production financial analytics UI, type-safe forms/API state, accessible charts |
| **Frontend (Initial DS Option)** | Streamlit | Rapid Data Science dashboarding & internal prototyping if chosen during audit |
| **Backend API** | Python, FastAPI, Pydantic, Uvicorn | Versioned REST APIs, request/response validation, OpenAPI docs |
| **Database & ORM** | PostgreSQL, SQLAlchemy, Alembic, `psycopg` / `asyncpg` | Normalized persistence, schema migrations, parameterized queries |
| **Data & ML** | Pandas, NumPy, SciPy, Scikit-learn, XGBoost, LightGBM, imbalanced-learn, Optuna | Data manipulation, pipelines, classification, imbalance handling, HPO |
| **Explainability & Fairness** | SHAP, Fairlearn | Global/local feature attributions, group-wise fairness auditing |
| **Visualization** | Matplotlib, Seaborn, Plotly (Notebooks/EDA); Recharts (Frontend) | Statistical plots and interactive charts |
| **MLOps & Monitoring** | MLflow, Evidently (or custom PSI/KS/JS), Docker, Docker Compose, GitHub Actions | Experiment tracking, model registry, drift detection, containerization, CI |
| **Testing** | Pytest, HTTPX, Vitest, Playwright | Unit, data, ML, API, DB, frontend, and E2E integration tests |

---

## 3. Repository Structure

```text
finsight-ai-credit-risk-intelligence/
├── frontend/
│   ├── app/
│   │   ├── dashboard/
│   │   ├── datasets/
│   │   ├── analytics/
│   │   ├── models/
│   │   ├── customers/
│   │   ├── explainability/
│   │   ├── segmentation/
│   │   ├── interventions/
│   │   └── monitoring/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── types/
│   └── tests/
├── backend/
│   ├── app/
│   │   ├── api/            # datasets.py, models.py, predictions.py, customers.py, monitoring.py, interventions.py, health.py
│   │   ├── core/           # config.py, security.py, logging.py
│   │   ├── schemas/        # Pydantic request/response models
│   │   ├── services/       # data_service.py, training_service.py, prediction_service.py, explanation_service.py
│   │   ├── repositories/   # DB CRUD abstractions
│   │   ├── db/             # models.py, session.py, migrations/
│   │   └── main.py
│   ├── tests/
│   └── Dockerfile
├── ml/
│   ├── data/               # Dataset loaders & source metadata
│   ├── validation/         # Schema & data quality engine
│   ├── preprocessing/      # Scikit-learn Pipelines & ColumnTransformers
│   ├── features/           # Feature engineering transformations
│   ├── training/           # Training & Optuna tuning scripts
│   ├── evaluation/         # Metrics, ROC/PR, calibration, threshold/cost optimization
│   ├── explainability/     # Global & local SHAP generators
│   ├── segmentation/       # K-Means clustering & profiling
│   ├── fairness/           # Fairlearn evaluation
│   ├── monitoring/         # PSI, KS, JS drift & delayed-label evaluation
│   └── inference/          # Model + pipeline + explainer loader
├── notebooks/
│   ├── 01_data_understanding.ipynb
│   ├── 02_data_quality.ipynb
│   ├── 03_eda.ipynb
│   ├── 04_preprocessing.ipynb
│   ├── 05_feature_engineering.ipynb
│   ├── 06_baseline_models.ipynb
│   ├── 07_model_benchmarking.ipynb
│   ├── 08_model_evaluation.ipynb
│   ├── 09_shap_explainability.ipynb
│   ├── 10_customer_segmentation.ipynb
│   └── 11_fairness_and_monitoring.ipynb
├── data/                   # Git-ignored raw/interim/processed; synthetic test fixtures
├── artifacts/              # Git-ignored large models; versioned reports
├── docs/                   # PRD.md, TRD.md, PROJECT_WORKFLOW.md, model_card.md, etc.
├── tests/                  # Cross-system integration tests
├── infra/                  # Deployment configs
├── .github/workflows/      # CI/CD pipelines
├── .env.example
├── .gitignore
├── docker-compose.yml
└── README.md
```

---

## 4. Data Engineering & Machine Learning Technical Specifications

### 4.1 Data Ingestion & Validation Engine (`ml/validation/`)
- **Supported Formats:** `.csv`, `.xlsx` (via `pandas` + `openpyxl`).
- **Security Checks:** Extension + MIME/content verification, configurable max file size, sanitized filenames (never trust user paths), no macro/script execution.
- **Validation Rules:**
  - Required columns presence & data type checks.
  - Missing value counts per column.
  - Exact duplicate rows and duplicate customer identifiers.
  - Infinite values (`np.inf`, `-np.inf`), invalid numeric strings.
  - Domain bounds: impossible ages (e.g., `< 18` or `> 120`), negative income where disallowed, invalid target labels (must be `{0, 1}`).
  - Constant/zero-variance columns and high-cardinality identifier detection.
  - Dataset fingerprint (SHA-256 checksum) for reproducibility.

### 4.2 Preprocessing & Leakage Prevention (`ml/preprocessing/`)
- **Imputation:** Column-specific strategy (median/mean/most-frequent + optional missingness indicators). Never drop all rows with missing values by default.
- **Outliers:** Inspect via IQR, percentiles, and box plots; apply domain-justified capping/handling rather than blind deletion.
- **Encoding & Scaling:** Categorical encoding (`OneHotEncoder` / `OrdinalEncoder` as appropriate); `StandardScaler` / `RobustScaler` for linear and distance-based models (Logistic Regression, K-Means).
- **Leakage Guardrail:** All transformers wrapped in `sklearn.pipeline.Pipeline` and `ColumnTransformer`, fitted **exclusively** on training folds (`X_train, y_train`). Identifiers (`CustomerID`) are excluded from features.

### 4.3 Feature Engineering (`ml/features/`)
Every engineered feature must be registered with:
1. Name, 2. Formula, 3. Source columns, 4. Business interpretation, 5. Missing-value handling, 6. Prediction-time availability, 7. Leakage assessment.
- **Primary Dataset (Give Me Some Credit):** Ratio/interaction features derived strictly from available point-in-time columns (e.g., total delinquency count, utilization-to-debt interactions, income-per-dependent).
- **Advanced Dataset (Home Credit):** SQL/Pandas aggregations across `bureau`, `previous_application`, and `installments_payments` strictly bounded by application cutoff time; chunked/Parquet processing for the ~2.68 GB dataset.

### 4.4 Splitting, Training, Imbalance & Tuning (`ml/training/`)
- **Splitting:** Stratified Train / Validation / Untouched Holdout Test split on labelled training data (competition test sets without labels are never used for evaluation). Temporal splits used when timestamps exist.
- **Models:** `DummyClassifier` (baseline), `LogisticRegression`, `DecisionTreeClassifier`, `RandomForestClassifier`, `XGBClassifier`, `LGBMClassifier` (optional).
- **Class Imbalance:** Compare unsampled baseline against `class_weight='balanced'`, random under/oversampling, and `SMOTE` (`imblearn.pipeline.Pipeline`, applied **only inside CV training folds**).
- **HPO:** `Optuna` or `RandomizedSearchCV` with fixed random seeds on Stratified K-Fold CV.

### 4.5 Evaluation, Calibration & Thresholding (`ml/evaluation/`)
- **Metrics:** Precision, Recall, F1-score, Specificity, ROC-AUC, PR-AUC (key for imbalanced data), Confusion Matrix, Brier Score, Calibration Curve, training/inference latency.
- **Calibration:** Compare raw vs. Platt (Sigmoid) vs. Isotonic calibration fitted on validation data.
- **Threshold Optimization:** Evaluate thresholds `[0.05 .. 0.95]` on validation predictions using configurable illustrative business cost matrix (`Cost_FN`, `Cost_FP`, `Cost_Review`).

### 4.6 Explainability, Segmentation & Fairness
- **SHAP (`ml/explainability/`):** `TreeExplainer` for tree ensembles, `LinearExplainer` for Logistic Regression. Output global summary/mean `|SHAP|` and local per-prediction base value + feature contributions + model version.
- **Segmentation (`ml/segmentation/`):** `KMeans` on scaled behavioral features; evaluate `k` via Inertia (Elbow) and Silhouette Score; profile clusters before naming.
- **Fairness (`ml/fairness/`):** `Fairlearn` `MetricFrame` for group-wise sample size, precision, recall, FPR, FNR, selection rate. Sensitive attributes are audited, not blindly used as operational decision features.

---

## 5. REST API Specification (`backend/app/api/`)

All endpoints are prefixed with `/api/v1` (except root `/health`), use Pydantic v2 schemas, return standard HTTP status codes (`200`, `201`, `400`, `404`, `422`, `500`), and paginate list endpoints (`limit`, `offset`).

| Category | Method | Endpoint | Purpose |
| :--- | :--- | :--- | :--- |
| **Health** | `GET` | `/health`, `/api/v1/health` | Service & DB health status (no secrets exposed) |
| **Datasets** | `POST` | `/api/v1/datasets/upload` | Upload CSV/Excel, validate size/type, store metadata |
| | `GET` | `/api/v1/datasets` | List uploaded/registered datasets (paginated) |
| | `GET` | `/api/v1/datasets/{dataset_id}` | Get dataset metadata |
| | `POST` | `/api/v1/datasets/{dataset_id}/validate` | Trigger schema & quality validation |
| | `GET` | `/api/v1/datasets/{dataset_id}/profile` | Retrieve data quality profile & warnings |
| **Models & Jobs** | `POST` | `/api/v1/models/train` | Trigger async/CLI training job with approved dataset & config |
| | `GET` | `/api/v1/jobs/{job_id}` | Check training job status |
| | `GET` | `/api/v1/models` | List models and registry states (`Candidate`, `Validated`, `Approved`, `Archived`) |
| | `GET` | `/api/v1/models/{model_id}` | Get model details |
| | `GET` | `/api/v1/models/{model_id}/metrics` | Get evaluation metrics, ROC/PR/calibration data |
| | `GET` | `/api/v1/models/{model_id}/versions` | List model versions |
| **Predictions** | `POST` | `/api/v1/predictions` | Single customer risk prediction (validates features against model schema) |
| | `POST` | `/api/v1/predictions/batch` | Batch prediction |
| | `GET` | `/api/v1/predictions/{prediction_id}` | Retrieve stored prediction |
| **Customers** | `GET` | `/api/v1/customers` | Paginated anonymized customer list |
| | `GET` | `/api/v1/customers/{customer_id}` | Customer profile |
| | `GET` | `/api/v1/customers/{customer_id}/risk` | Latest risk score, band, early warnings, segment |
| | `GET` | `/api/v1/customers/{customer_id}/explanation` | Local SHAP contributions for customer prediction |
| **Segments** | `GET` | `/api/v1/segments` | List behavioral segments & cluster profiles |
| | `GET` | `/api/v1/segments/{segment_id}` | Get segment details |
| **Fairness & Monitoring** | `GET` | `/api/v1/fairness/report` | Group-wise fairness metrics & sample-size warnings |
| | `GET` | `/api/v1/monitoring/drift` | Feature/prediction/attribution drift report (PSI/KS/JS) |
| | `GET` | `/api/v1/monitoring/model-performance` | Delayed-label performance (only when actual labels exist) |
| | `GET` | `/api/v1/monitoring/summary` | Overall monitoring status |
| **Interventions** | `GET` | `/api/v1/interventions` | List analyst review/intervention records |
| | `POST` | `/api/v1/interventions` | Create human-review intervention record |
| | `PATCH` | `/api/v1/interventions/{intervention_id}` | Update review status/outcome |

---

## 6. Database Schema (`PostgreSQL` + `Alembic`)

Normalized relational schema with UUID/integer primary keys, foreign key constraints, indexes on lookup/timestamp columns, and `created_at` / `updated_at` timestamps:

1. **`users`**: `id` (PK), `email` (unique), `hashed_password`, `role`, `created_at`, `updated_at`
2. **`datasets`**: `id` (PK), `name`, `source`, `filename`, `schema_json`, `row_count`, `fingerprint_sha256` (unique), `validation_status`, `uploaded_at`
3. **`customers`**: `id` (PK), `anonymized_customer_id` (unique, indexed), `dataset_id` (FK → `datasets.id`), `permitted_attributes_json`, `created_at`
4. **`experiments`**: `id` (PK), `mlflow_run_id` (unique), `dataset_id` (FK), `algorithm`, `hyperparameters_json`, `random_seed`, `created_at`
5. **`models`**: `id` (PK), `name`, `algorithm`, `version`, `dataset_id` (FK), `experiment_id` (FK → `experiments.id`), `artifact_path`, `status` (`Candidate` | `Validated` | `Approved` | `Archived`), `trained_at`
6. **`model_metrics`**: `id` (PK), `model_id` (FK → `models.id`), `eval_dataset_id` (FK), `split_type`, `threshold`, `precision`, `recall`, `f1_score`, `roc_auc`, `pr_auc`, `brier_score`, `recorded_at`
7. **`segments`**: `id` (PK), `model_or_exp_id`, `cluster_index`, `label`, `characteristics_json`, `silhouette_score`, `created_at`
8. **`predictions`**: `id` (PK), `customer_id` (FK → `customers.id`), `model_id` (FK → `models.id`), `probability`, `risk_band`, `status`, `predicted_at` (indexed)
9. **`explanations`**: `id` (PK), `prediction_id` (FK → `predictions.id`, unique), `method` (`SHAP`), `base_value`, `contributions_json`, `created_at`
10. **`interventions`**: `id` (PK), `customer_id` (FK → `customers.id`), `prediction_id` (FK → `predictions.id`), `reviewer_id` (FK → `users.id`), `review_status`, `proposed_action`, `notes`, `outcome`, `created_at`, `updated_at`
11. **`monitoring_logs`**: `id` (PK), `model_id` (FK → `models.id`), `reference_dataset_id` (FK), `incoming_window`, `drift_metric`, `drift_value`, `threshold`, `alert_triggered`, `checked_at`
12. **`audit_logs`**: `id` (PK), `actor_id` (FK → `users.id`), `action`, `resource_type`, `resource_id`, `metadata_json`, `created_at` (indexed)

---

## 7. Security, Governance & Testing Requirements

### 7.1 Security & Privacy
- Store all secrets/DB credentials in `.env` (git-ignored); provide `.env.example` with placeholders only.
- Parameterized SQL via SQLAlchemy ORM; strict Pydantic input validation; CORS restricted to configured origins.
- Password hashing (e.g., `bcrypt`/`argon2`) and RBAC where authentication is enabled; rate limiting for public deployments.
- Sanitize error responses (no stack traces or DB internals leaked); no PII or secrets in logs.
- Exclude raw datasets (`data/raw/`), large artifacts (`artifacts/models/`), and `.env` via `.gitignore`.

### 7.2 Testing Suite
- **Data Pipeline Tests (`Pytest`):** Valid CSV/XLSX, missing target/features, extra columns, invalid types, duplicates, `inf`, unexpected target classes, empty/corrupt/oversized files, synthetic edge cases.
- **ML Tests (`Pytest`):** Pipeline fit/transform, artifact serialization/reload, prediction schema, probability bounds `[0, 1]`, feature ordering, missing feature rejection, reproducibility, leakage checks.
- **Backend Tests (`Pytest` + `HTTPX`):** Health, upload, validation, profile, model registry, prediction, explanation, DB CRUD, error codes, auth.
- **Frontend Tests (`Vitest` + `Playwright`):** Navigation, form validation, upload flow, loading/empty/error states, responsive layout, API integration.
- **E2E Integration Test:** `Frontend → FastAPI → ML Service → PostgreSQL → API Response → Frontend` using real trained artifacts (no mocked predictions).

---

## 8. Deployment & CI/CD

- **Containerization:** `Dockerfile` for FastAPI backend, `Dockerfile` for frontend, `docker-compose.yml` orchestrating `frontend`, `backend`, `postgres`, and `mlflow`.
- **CI Pipeline (`.github/workflows/`):** Automated linting, `pytest` suite, frontend build/tests on every push/PR.
- **Hosting Targets:** Managed PostgreSQL + Python backend host (e.g., Render) + Frontend host (Vercel / Streamlit Community Cloud), configured strictly via environment variables and verified via `/api/v1/health` and E2E smoke tests.
