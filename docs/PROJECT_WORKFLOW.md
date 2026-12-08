# FinSight AI 2.0 — Complete End-to-End Project Workflow

**Project Title:** FinSight AI — Explainable Credit Risk, Loan Default Prediction & Early Intervention Intelligence Platform  
**Repository Name:** `finsight-ai-credit-risk-intelligence`  
**Document Purpose:** Complete, step-by-step operational and technical workflow from Phase 0 to Phase 17 (and Milestones 0–9), without skipping any stage, rule, or deliverable.

---

## End-to-End Workflow at a Glance

```text
Phase 0: Existing Project Audit & Planning (Approval Gate)
   │
   ▼
Phase 1: Dataset Collection, Licensing & Understanding
   │
   ▼
Phase 2: Data Ingestion & Automated Quality Validation
   │
   ▼
Phase 3: Data Cleaning, Preprocessing & Leakage Prevention
   │
   ▼
Phase 4: Exploratory Data Analysis (EDA)
   │
   ▼
Phase 5: Feature Engineering (Point-in-Time Validated)
   │
   ▼
Phase 6: ML Model Development & Benchmarking
   │
   ▼
Phase 7: Model Evaluation, Calibration & Threshold Optimization
   │
   ▼
Phase 8: Explainable AI (Global & Local SHAP)
   │
   ▼
Phase 9: Unsupervised Customer Segmentation (K-Means)
   │
   ▼
Phase 10: Fairness Audit, Risk Intelligence & Early Intervention
   │
   ▼
Phase 11 & 12: FastAPI Backend + PostgreSQL Database Integration
   │
   ▼
Phase 13: UI/UX 8-Stage Design & Frontend Dashboard Development
   │
   ▼
Phase 14: MLOps (MLflow, Model Registry, Champion-Challenger, Drift, Docker)
   │
   ▼
Phase 15: Comprehensive Testing & Quality Assurance
   │
   ▼
Phase 16: Cloud/Container Deployment & Smoke Verification
   │
   ▼
Phase 17: Documentation, Model Card, Resume & Interview Preparation
```

---

## Phase 0 — Existing Project Audit & Planning (Milestone 0 — Mandatory Gate)

**Rule:** Never write application code before auditing existing assets and getting architecture approval.

### Step 0.1 — Inspect Existing Repository / Files
1. Inspect complete directory structure, `README.md`, and config files.
2. Review existing frontend, backend, ML models, notebooks, preprocessing logic, API endpoints, database schema, and UI screenshots.
3. Identify working features, incomplete features, bugs, technical debt, and reusable components.
4. **Guardrails:** Do not delete source code, overwrite configs without explanation, assume a file works just because it exists, or claim to have inspected unavailable files. Create a backup or Git branch before major changes.

### Step 0.2 — Competitor & Reference Research (`docs/competitor_analysis.md`)
Study publicly documented capabilities of:
- **SAS Risk Modeling:** Data prep, feature engineering, ML, SHAP/LIME, fairness, backtesting, monitoring, governance.
- **Experian PowerCurve:** Credit decisioning, analytics, strategy design, customer lifecycle workflows.
- **Google Cloud Vertex AI:** Model explainability, feature attribution monitoring, training-serving skew, data drift.
- **IBM AI Explainability 360:** Stakeholder-specific explanations (data scientists, loan officers, consumers) via FICO HELOC.
Document strengths, limitations, feasible features, excluded enterprise features, and FinSight AI's defensible open-source advantages.

### Step 0.3 — Phase 0 Deliverables & Approval Gate
- Existing project audit report & missing features list.
- Final PRD, TRD, API plan, DB plan, UI/UX plan, dataset decision, and 6-week / 10-milestone roadmap.
- Resolve open setup decisions (existing repo status, OS/RAM/Python environment, frontend choice confirmation, DB confirmation).

---

## Phase 1 — Dataset Collection & Understanding (Milestone 1)

**Rule:** Never merge datasets with incompatible targets, populations, or horizons into one training set. Keep separate pipelines.

### Step 1.1 — Dataset Acquisition Priority Order
1. **Primary Dataset — Give Me Some Credit (Kaggle):**
   - ~250,000 borrowers total; target `SeriousDlqin2yrs` (`1` = 90+ days past due or worse in next 2 years, `0` = not observed).
   - Sign in to Kaggle, accept competition rules, download raw files unchanged, record acquisition date and SHA-256 checksum.
   - **Critical:** Competition test file has no target labels; use only the labelled training file to create controlled train/val/holdout splits.
2. **Secondary Validation — UCI Default of Credit Card Clients:**
   - 30,000 rows, 23 features, 6 months of bill/payment history, next-month default target (Taiwan credit-card population). Used as an independent generalization experiment.
3. **Advanced Multi-Table Benchmark — Home Credit Default Risk (Kaggle):**
   - ~2.68 GB across 10 relational CSVs (`application_train`, `bureau`, `bureau_balance`, `previous_application`, `POS_CASH_balance`, `credit_card_balance`, `installments_payments`, etc.).
   - Check RAM/disk first; use chunked processing or Parquet conversion and strict application-cutoff joins.
4. **Optional Explainability Benchmark — FICO HELOC (IBM AIX360):**
   - Optional separate explainability experiment after verifying license/access terms.
5. **Macroeconomic Context — RBI & World Bank Open Data:**
   - RBI (`rbi.org.in`, `data.rbi.org.in`: credit growth, NPA trends, Financial Stability Reports) and World Bank (`data.worldbank.org`: GDP growth, inflation, unemployment, financial inclusion).
   - Displayed as **aggregate market context only**; never merged into individual borrower rows without valid geo-time alignment.
6. **Synthetic Test Data (`SYN_000001`+):**
   - Python-generated records for upload, validation, API, UI, and edge-case testing. Never used as real customers or to claim model accuracy.

### Step 1.2 — Phase 1 Deliverables
- Raw datasets stored locally (excluded from Git via `.gitignore`).
- Dataset source register, license/terms notes, data dictionary, target definition, missing-value & class distribution summary, known limitations, and dataset version/fingerprint.

---

## Phase 2 — Data Ingestion & Automated Quality Validation (Milestone 2)

### Step 2.1 — Secure Ingestion Workflow
1. User uploads `.csv` or `.xlsx` (via `Pandas` + `OpenPyXL`).
2. Validate file extension, content/MIME type, and configurable max file size; reject unsupported types.
3. Sanitize filenames/paths; never execute macros or arbitrary scripts.
4. Detect encoding issues, parse column names and data types, and generate a dataset fingerprint.

### Step 2.2 — Automated Schema & Quality Validation Rules
Check and report (never silently delete records):
- Required columns presence & expected data types.
- Missing value counts per column.
- Exact duplicate rows and duplicate customer IDs.
- Invalid numeric values and infinite values (`inf`, `-inf`).
- Domain validity: impossible ages, negative income (where disallowed), unexpected categorical values, invalid target classes.
- Constant (zero-variance) columns, high-cardinality identifiers, unexpected schema drift, invalid dataset sizes.

### Step 2.3 — Phase 2 Deliverables
- Reusable ingestion & validation engine (`ml/validation/`), structured Python logging, dataset profile, and visible Data Quality Report.

---

## Phase 3 — Data Cleaning, Preprocessing & Leakage Prevention (Milestone 2)

### Step 3.1 — Column-by-Column Cleaning Decisions
1. **Missing Values:** Choose per-column strategy (median imputation, justified mean, most-frequent, missingness indicator, or domain rule). Do not blindly drop all rows with missing values.
2. **Duplicates:** Inspect row-level meaning before removing repeated customer records.
3. **Outliers:** Inspect via IQR, box plots, percentiles, and domain context; investigate suspicious/impossible values without blindly deleting valid extremes.
4. **Encoding:** Encode categorical columns according to cardinality and model type (`OneHotEncoder` / `OrdinalEncoder`).
5. **Scaling:** Apply `StandardScaler` / `MinMaxScaler` / `RobustScaler` for linear and distance-based models (Logistic Regression, K-Means); tree models generally do not require scaling.

### Step 3.2 — Strict Data Leakage Prevention
- Exclude identifier columns (`CustomerID`) from predictive features.
- Exclude any future/post-outcome information not available at prediction time.
- Wrap all imputers, encoders, and scalers inside `Scikit-learn` `Pipeline` and `ColumnTransformer`.
- **Fit preprocessing strictly on training data/folds only**, then transform validation and test sets.

---

## Phase 4 — Exploratory Data Analysis (EDA) (Milestone 2)

### Step 4.1 — Statistical & Visual Investigation (`notebooks/03_eda.ipynb`)
Analyze using `Pandas`, `NumPy`, `Matplotlib`, `Seaborn`, and `Plotly`:
1. Dataset dimensions, data types, and statistical summary.
2. Target class distribution & default/non-default imbalance ratio.
3. Missing-value patterns across columns.
4. Univariate & target-stratified distributions: Age, Monthly Income, Debt Ratio, Credit Utilization, Delinquency History (30–59, 60–89, 90+ days late).
5. Correlation matrix & multicollinearity inspection.
6. Outlier inspection across numerical features.

### Step 4.2 — Documentation Rule
- Create 8–12 meaningful charts with clear titles, axis labels, and units.
- Never invent an EDA insight before running the analysis.
- Record for every finding: *What was observed → Supporting data → Why it matters → Impact on prep/modeling → Interpretation limitations.*

---

## Phase 5 — Feature Engineering (Milestone 3)

### Step 5.1 — Creating Prediction-Time-Valid Features
Derive features strictly from columns available at prediction time (never invent historical payment dates if unavailable):
- **Primary Dataset:** Ratios and aggregations such as Debt-to-Income (`DTI`), Credit Utilization, Total Past-Due Count, Severe-to-Mild Delinquency Ratio, Income-per-Dependent, Credit Lines per Age.
- **Home Credit (Advanced):** Relational SQL/Pandas aggregations across `bureau`, `previous_application`, `POS_CASH_balance`, `credit_card_balance`, and `installments_payments` strictly filtered to records prior to application cutoff.

### Step 5.2 — 7-Point Feature Documentation Standard
Every engineered feature must document:
1. Name
2. Formula
3. Source columns
4. Business interpretation
5. Missing-value handling
6. Prediction-time availability
7. Leakage assessment

---

## Phase 6 — Machine Learning Model Development (Milestones 3 & 4)

### Step 6.1 — Data Splitting Strategy
1. Split labelled training data into **Train**, **Validation**, and **Untouched Final Holdout Test** partitions using **Stratified Splitting**.
2. Use **Temporal Splitting** when genuine timestamps exist.
3. Never tune hyperparameters or select thresholds on the final holdout test set.

### Step 6.2 — Model Benchmarking Suite
1. **Baselines:** `DummyClassifier`, `LogisticRegression` (interpretable coefficients + probabilities).
2. **Tree-Based Models:** `DecisionTreeClassifier`, `RandomForestClassifier`, `XGBoost` (`XGBClassifier`), and `LightGBM` (`LGBMClassifier`, where justified).
3. Document for each model: selection rationale, preprocessing needs, hyperparameters, training duration, validation metrics, strengths, limitations, and inference requirements.

### Step 6.3 — Class Imbalance & Hyperparameter Optimization
- **Imbalance Handling (Training Folds Only):** Compare unsampled baseline vs. `class_weight='balanced'`, random undersampling, random oversampling, and `SMOTE` (via `imblearn` inside CV folds only—never on holdout test data).
- **Hyperparameter Tuning:** Run `Optuna` / `RandomizedSearchCV` / `GridSearchCV` with Stratified K-Fold CV and fixed random seeds.

---

## Phase 7 — Model Evaluation, Calibration & Threshold Optimization (Milestone 4)

### Step 7.1 — Comprehensive Evaluation Metrics
Never rely on Accuracy alone (e.g., 95% accuracy on 5% default data can still miss every default). Report:
- **Precision, Recall, F1-Score, Specificity**
- **ROC-AUC** (ranking ability) & **PR-AUC** (minority-class performance)
- **Confusion Matrix** (TP, FP, TN, FN)
- **Brier Score & Calibration Curve**
- **Training & Inference Latency**

### Step 7.2 — Probability Calibration & Business-Cost Thresholding
1. **Calibration:** Compare raw probabilities vs. **Sigmoid/Platt Scaling** and **Isotonic Regression** fitted on validation data.
2. **Threshold Optimization:** Sweep probability thresholds (instead of fixing `0.50`) on validation predictions.
3. **Business Cost Analysis:** Evaluate configurable illustrative cost assumptions (`False Negative Cost`, `False Positive Cost`, `Review Cost`), clearly labeled as illustrative, and document the chosen threshold trade-offs.
4. **Final Holdout & External Validation:** Evaluate the selected pipeline once on the untouched holdout test set, and run independent validation on UCI/FICO benchmarks.

---

## Phase 8 — Explainable AI using SHAP (Milestone 5)

### Step 8.1 — Global Explanations
- Compute SHAP values using the model-appropriate explainer (`TreeExplainer` / `LinearExplainer`).
- Generate **SHAP Summary Plot**, **Mean Absolute SHAP Importance Chart**, and **Feature Dependence Analysis**.

### Step 8.2 — Local (Individual Customer) Explanations
- For any customer prediction, return: predicted probability, model baseline expectation, positive risk contributors (increasing score), negative risk contributors (decreasing score), exact SHAP values, and plain-language summary.
- **Guardrail:** Present SHAP as feature contributions to the *model's output*, never as causal proof that a feature caused a customer to default. Tie every explanation to the exact model version.

---

## Phase 9 — Customer Segmentation using K-Means (Milestone 5)

1. Select meaningful behavioral/financial features (exclude customer IDs and target labels).
2. Handle missing values and scale features (`StandardScaler` / `RobustScaler`).
3. Sweep cluster counts `k` and inspect **Elbow Inertia** and **Silhouette Score**.
4. Evaluate cluster stability and inspect cluster centroids/profiles.
5. Assign descriptive, human-readable segment names *only after* inspecting profiles (e.g., *Stable Repayment Profile*, *High Credit Utilization Profile*, *Higher Debt Burden Profile*, *Irregular Repayment Profile*).
6. **Guardrail:** Never equate an unsupervised cluster with a verified default label.

---

## Phase 10 — Fairness Audit, Risk Intelligence & Early Intervention (Milestone 5)

### Step 10.1 — Fairness & Bias Evaluation (`Fairlearn`)
- Where lawful group attributes are available, evaluate group sample sizes, group-wise precision, recall, FPR, FNR, and selection-rate differences.
- Avoid drawing conclusions from tiny sample groups; document missing protected-attribute limitations; never treat SHAP as proof of fairness; keep human review mandatory.

### Step 10.2 — Risk Intelligence & Early Intervention Engine
- **Risk Score & Configurable Bands:** Map calibrated probability to configurable Low / Medium / High risk bands (not arbitrary universal standards).
- **Early Warning Indicators:** Highlight high credit utilization, repeated late payments, elevated DTI, etc.
- **Review Prioritization & Analyst Actions:** Rank customers for human analyst review; suggest non-binding actions (account review, repayment history check, financial counseling info, authorized reminder, human referral).
- **What-If Analysis:** Simulate how changing user-selected features alters model probability—explicitly labeled as a *hypothetical model simulation*, not a guaranteed outcome.

---

## Phase 11 & 12 — Backend API (FastAPI) & Database (PostgreSQL) (Milestone 6)

### Step 11.1 — Modular FastAPI Backend (`backend/app/`)
Separate `api/`, `core/`, `schemas/`, `services/`, `repositories/`, and `db/`:
- **Health:** `GET /health`, `GET /api/v1/health`
- **Datasets:** `POST /api/v1/datasets/upload`, `GET /api/v1/datasets`, `GET /api/v1/datasets/{id}`, `POST /api/v1/datasets/{id}/validate`, `GET /api/v1/datasets/{id}/profile`
- **Models & Jobs:** `POST /api/v1/models/train`, `GET /api/v1/jobs/{job_id}`, `GET /api/v1/models`, `GET /api/v1/models/{id}`, `GET /api/v1/models/{id}/metrics`, `GET /api/v1/models/{id}/versions`
- **Predictions:** `POST /api/v1/predictions`, `POST /api/v1/predictions/batch`, `GET /api/v1/predictions/{id}`
- **Customers:** `GET /api/v1/customers`, `GET /api/v1/customers/{id}`, `GET /api/v1/customers/{id}/risk`, `GET /api/v1/customers/{id}/explanation`
- **Segments, Fairness & Monitoring:** `GET /api/v1/segments`, `GET /api/v1/segments/{id}`, `GET /api/v1/fairness/report`, `GET /api/v1/monitoring/drift`, `GET /api/v1/monitoring/model-performance`, `GET /api/v1/monitoring/summary`
- **Interventions:** `GET /api/v1/interventions`, `POST /api/v1/interventions`, `PATCH /api/v1/interventions/{id}`

### Step 11.2 — PostgreSQL Schema & Migrations (`Alembic`)
Implement normalized tables with PKs, FKs, unique constraints, indexes, and timestamps:
`users`, `datasets`, `customers`, `experiments`, `models`, `model_metrics`, `segments`, `predictions`, `explanations`, `interventions`, `monitoring_logs`, and `audit_logs`.
- Use anonymized customer IDs only; minimize sensitive data; parameterize all queries via SQLAlchemy ORM.

---

## Phase 13 — UI/UX Design & Frontend Dashboard (Milestone 7)

### Step 13.1 — 8-Stage Senior UI/UX Design Process (Do Not Skip)
1. **Product Discovery:** Align flows for Data Scientist, Financial Risk Analyst, and Manager/Reviewer.
2. **Information Architecture:** Sidebar navigation, page hierarchy, user flows.
3. **Low-Fidelity Wireframes:** Layouts for all core views before coding.
4. **Design System:** Clean, light-mode fintech palette (restrained red/amber/green + text labels for risk), typography scale, spacing, borders, accessible tables/charts.
5. **High-Fidelity Interface:** Build reusable components (Next.js App Router + React + TypeScript + Tailwind + shadcn/ui + Recharts + TanStack Query + React Hook Form + Zod; or Streamlit for initial DS prototype).
6. **Interaction States:** Empty, loading, upload progress, validation success/warning/failure, training progress, no prediction found, API error, DB unavailable, no monitoring data, permission denied.
7. **Accessibility & Usability:** Keyboard navigation, contrast, form labels, chart descriptions, focus states, responsive layout.
8. **UI Review:** Audit implemented pages against wireframes and fix hierarchy/spacing inconsistencies.

### Step 13.2 — Required Application Pages
1. Executive Dashboard
2. Dataset Management
3. Data Quality & Profiling
4. Exploratory Data Analysis
5. Feature Engineering
6. Model Training & Comparison
7. Model Evaluation
8. Customer Risk Prediction
9. Explainable AI
10. Customer Segmentation
11. Fairness & Bias Analysis
12. Early Intervention Center
13. Model Monitoring
14. Experiment Tracking & Model Registry
15. Documentation & Model Card

*(Every metric and chart must come from live APIs or stored experiment artifacts—never hardcoded.)*

---

## Phase 14 — MLOps, Experiment Tracking & Monitoring (Milestone 8)

1. **MLflow Tracking:** Log experiment name, run ID, dataset version, feature pipeline version, algorithm, hyperparameters, random seed, training duration, validation/test metrics, and model artifact.
2. **Model Registry & Governance:** Track states (`Candidate`, `Validated`, `Approved`, `Archived`).
3. **Champion-Challenger Evaluation:** Compare candidate vs. approved champion on identical validation protocol across metrics, calibration, fairness, and stability before promotion.
4. **Data Drift Monitoring:** Compare incoming features/predictions/attributions against reference distributions using **PSI**, **KS test**, and **Jensen-Shannon divergence** with documented thresholds. Clearly distinguish *data drift* from *proven performance degradation*.
5. **Delayed-Label Performance Monitoring:** Evaluate real-world metrics only when genuine outcome labels become available later.
6. **Dockerization:** `Dockerfile`s + `docker-compose.yml` for frontend, backend, PostgreSQL, and MLflow.

---

## Phase 15 — Testing & Quality Assurance (Milestone 8)

1. **Data Pipeline Tests (`Pytest`):** Valid files, missing target/features, extra columns, invalid types, duplicates, `inf`, unexpected target classes, empty/corrupt/oversized files, synthetic edge cases.
2. **ML Tests (`Pytest`):** Pipeline training, serialization/reload, prediction schema, probability `[0, 1]`, feature ordering, missing feature rejection, version consistency, reproducibility, leakage checks.
3. **Backend API Tests (`Pytest` + `HTTPX`):** Health, upload, validation, profile, registry, prediction, explanation, DB persistence, error sanitization, auth.
4. **Frontend Tests (`Vitest` + `Playwright`):** Navigation, form validation, upload flow, loading/error states, filters, API integration, responsive layout, prediction/explanation rendering.
5. **End-to-End Integration Test:** `Frontend → FastAPI → ML Service → PostgreSQL → API Response → Frontend` with real model artifacts (no mocked predictions).

---

## Phase 16 — Deployment (Milestone 8)

1. Clean repository, finalize `requirements.txt` / `package.json`, `.env.example`, and `.gitignore`.
2. Configure environment variables and provision managed PostgreSQL.
3. Deploy FastAPI backend (e.g., Render) and verify `GET /api/v1/health`.
4. Deploy frontend (e.g., Vercel / Streamlit Community Cloud) and connect to backend URL.
5. Run end-to-end smoke tests with synthetic/demo data (never upload real sensitive customer data to public deployments).
6. Configure GitHub Actions CI workflow for automated tests.

---

## Phase 17 — Documentation, Model Card & Resume Preparation (Milestone 9)

### Step 17.1 — Required Documentation (`docs/` & `README.md`)
- `README.md`: Overview, problem statement, key features, architecture diagram, dataset sources, tech stack, ML methodology, verified evaluation results, explainability examples, screenshots, installation/run instructions, API docs, deployment, limitations & future scope.
- `docs/`: `PRD.md`, `TRD.md`, `PROJECT_WORKFLOW.md`, `architecture.md`, `competitor_analysis.md`, `dataset_sources.md`, `data_dictionary.md`, `data_quality_report.md`, `model_evaluation.md`, `fairness_report.md`, `model_card.md`, `api_documentation.md`, `database_schema.md`, `ux_design.md`, `deployment.md`.

### Step 17.2 — Model Card Contents
- Intended use & prohibited uses, training dataset & target definition, evaluation methodology, verified performance metrics, calibration & fairness limitations, known weaknesses.

### Step 17.3 — Resume & Interview Readiness
- Only include verified, measured metrics from actual runs (never fabricate 98%–99% accuracy).
- Be prepared to explain: leakage prevention, imbalance/PR-AUC vs. accuracy, calibration, business-cost threshold selection, SHAP global vs. local interpretation, K-Means profiling, fairness limitations, FastAPI + PostgreSQL architecture, MLflow versioning, and drift monitoring.

---

## 6-Week Recommended Execution Roadmap

| Week | Focus Areas | Primary Deliverable |
| :--- | :--- | :--- |
| **Week 1** | Phase 0 Audit, Give Me Some Credit & UCI acquisition, Data Dictionary, Ingestion, Validation, Cleaning, EDA | Audit Report + `03_eda.ipynb` |
| **Week 2** | Feature Engineering, Baseline Models, Random Forest, XGBoost, LightGBM, Stratified CV, Optuna Tuning | Trained & Benchmarked Models |
| **Week 3** | Evaluation Metrics, Calibration, Business-Cost Thresholding, SHAP Explainability, K-Means Segmentation, Fairlearn | ML Evaluation, SHAP & Fairness Reports |
| **Week 4** | FastAPI REST APIs, Pydantic Schemas, PostgreSQL Schema, Alembic Migrations, Model Serving Integration | Working Backend + API Docs |
| **Week 5** | 8-Stage UI/UX Design, Frontend Dashboard Pages, MLflow Tracking, Drift Monitoring | Complete Integrated Application |
| **Week 6** | Pytest / Vitest / Playwright / E2E Tests, Docker Compose, GitHub Actions CI, Deployment, Docs & Model Card | Portfolio-Ready Release |
