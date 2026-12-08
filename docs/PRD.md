# Product Requirements Document (PRD) — FinSight AI 2.0

**Project Title:** FinSight AI — Explainable Credit Risk, Loan Default Prediction & Early Intervention Intelligence Platform  
**Repository Name:** `finsight-ai-credit-risk-intelligence`  
**Tagline:** *From borrower data to explainable risk insights.*  
**Document Version:** 1.0  
**Last Updated:** 2026-12-09  

---

## 1. Executive Summary & Vision

FinSight AI 2.0 is an end-to-end **Explainable Credit Risk, Loan Delinquency Prediction, and Early Intervention Intelligence Platform**. Rather than being a standalone machine learning notebook or simple binary classifier, FinSight AI 2.0 combines Data Science, Machine Learning, Explainable AI (XAI), Customer Segmentation, Fairness Auditing, Full-Stack Web Engineering, and MLOps into a production-grade, portfolio-ready decision-support platform.

Suppose a financial institution manages historical financial records for 50,000+ borrowers. FinSight AI enables analysts, data scientists, and managers to answer six core operational and analytical questions using data-driven evidence:
1. Which customers are at higher risk of future payment delay or serious delinquency?
2. What is each customer's estimated risk probability and risk tier?
3. Which financial and behavioral factors are driving the risk score upward or downward?
4. Why did the model classify a specific customer as high-risk (individual/local explanation)?
5. Which customers should be prioritized for human review or early financial support?
6. Is the model's data distribution drifting or is its performance degrading over time?

---

## 2. Product Objectives & Success Goals

### 2.1 Primary Objectives
- **Accurate & Calibrated Risk Estimation:** Predict serious delinquency probability using benchmarked ML models (Logistic Regression, Decision Tree, Random Forest, XGBoost, LightGBM) with probability calibration and business-cost-aware threshold tuning.
- **Transparent Explainability:** Provide both global feature importance and local per-customer SHAP explanations in plain, non-causal language.
- **Actionable Risk Intelligence:** Group customers via unsupervised K-Means segmentation, surface early-warning indicators, prioritize human review queues, and support hypothetical what-if simulations.
- **Responsible & Fair AI:** Audit model performance across demographic/group attributes (via Fairlearn where lawful and available), document limitations, and enforce human-in-the-loop review.
- **Reproducible MLOps & Full-Stack Integration:** Persist datasets, models, predictions, explanations, interventions, and drift logs in PostgreSQL, track experiments in MLflow, serve via FastAPI, and visualize in a polished web dashboard.

### 2.2 Portfolio & Reviewer Success Criteria
A technical reviewer or interviewer must be able to:
1. Understand the business problem and inspect original dataset sources/licenses.
2. Reproduce data ingestion, validation, cleaning, EDA, and feature engineering.
3. Compare multiple ML algorithms on stratified/temporal splits with honest holdout metrics.
4. Inspect individual SHAP explanations, customer segments, fairness reports, and model cards.
5. Interact with a live dashboard backed by documented FastAPI endpoints and PostgreSQL.
6. Verify experiment tracking, model versioning, drift monitoring, automated tests, and Docker setup.

---

## 3. Scope, Guardrails & Non-Goals

### 3.1 In-Scope
- Public benchmark dataset ingestion, CSV/Excel upload, automated data quality profiling, and schema validation.
- Reproducible preprocessing, leakage prevention, EDA, and documented feature engineering.
- Multi-model benchmarking, hyperparameter tuning, class-imbalance experiments, calibration, and threshold optimization.
- Global & local SHAP explainability, K-Means segmentation, Fairlearn fairness auditing, and early intervention decision support.
- FastAPI REST backend, PostgreSQL database, MLflow experiment tracking, drift monitoring, Docker containerization, and CI/CD.

### 3.2 Strict Guardrails & Out-of-Scope (Prohibited Uses)
FinSight AI 2.0 is strictly a **decision-support and research platform**. It must **NEVER**:
- Automatically approve or reject real loan applications.
- Automatically deny financial services or penalize customers.
- Automatically contact borrowers, trigger collections, or alter credit limits without an authorized human workflow.
- Claim that a model probability is a guaranteed future outcome or that a SHAP value proves causation.
- Claim that public benchmark datasets (US/Taiwan/international) represent real-world Indian lending performance without local validation.
- Use fake/hardcoded dashboard KPIs, fabricated metrics, or synthetic labels to claim real-world accuracy.

---

## 4. Target User Personas & Journeys

| Persona | Role | Primary Needs | Key Pages Used |
| :--- | :--- | :--- | :--- |
| **Persona A: Data Scientist** | Model Builder & Researcher | Dataset profiling, EDA, feature engineering, model training, experiment tracking, calibration, SHAP, fairness, drift monitoring | Dataset Management, Data Quality, EDA, Feature Engineering, Model Training & Comparison, Model Evaluation, Fairness, Experiment Tracking & Registry |
| **Persona B: Financial Risk Analyst** | Day-to-Day Decision Support | Customer risk scores, local SHAP reasons, early-warning indicators, customer segments, review prioritization, what-if simulation, logging human interventions | Executive Dashboard, Customer Risk Prediction, Explainable AI, Customer Segmentation, Early Intervention Center |
| **Persona C: Manager / Reviewer** | Governance & Oversight | Portfolio-level risk summaries, model health, monitoring status, audit trails, model cards, limitations | Executive Dashboard, Model Monitoring, Documentation & Model Card |

### 4.1 Core End-to-End User Journey
1. Analyst/DS opens FinSight AI and uploads a CSV/Excel dataset (or selects a registered benchmark dataset).
2. System validates schema, data types, missing values, duplicates, and generates a **Data Quality Report**.
3. User explores **EDA** charts and insights, then inspects engineered features.
4. User triggers or reviews **Model Training & Comparison** across baseline and tree-based models, inspects calibration/ROC/PR curves, and reviews the promoted Champion model.
5. Analyst selects a **Customer ID** (`CUST_001` / `SYN_000001`), views the **estimated delinquency probability**, **risk band**, **SHAP explanation** (factors increasing/decreasing risk), and **behavioral segment**.
6. Analyst runs optional **What-If simulation** (clearly labeled as hypothetical) and logs a **human-review intervention record** in the Early Intervention Center.
7. Prediction, model version, explanation, and intervention are persisted in **PostgreSQL**; **Model Monitoring** tracks incoming feature/prediction drift against the reference distribution.

---

## 5. Dataset Strategy & Sources

Datasets with different target definitions, populations, and horizons must **NEVER** be merged into one training set. Each runs in an independent pipeline.

| Priority | Dataset | Role | Source & Scale | Target Definition | Key Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1 (Primary)** | **Give Me Some Credit** | Main supervised delinquency pipeline, baseline & benchmarking | Kaggle (~250,000 borrowers total; labelled train + unlabelled test) | `SeriousDlqin2yrs` (1 = 90+ days past due or worse in next 2 years) | Older dataset; Kaggle competition rules apply; competition test file has no labels (use labelled train file for train/val/holdout splits) |
| **2 (Secondary)** | **UCI Default of Credit Card Clients** | Independent cross-dataset validation experiment | UCI ML Repository (30,000 rows, 23 features) | Next-month credit card payment default | Historical Taiwan credit-card customers; not directly representative of Indian lending |
| **3 (Advanced)** | **Home Credit Default Risk** | Multi-table relational data engineering & aggregation benchmark | Kaggle (~2.68 GB across 10 files: `application_train`, `bureau`, `previous_application`, `installments_payments`, etc.) | Loan repayment difficulty/default | High memory/storage footprint; requires chunking/Parquet & strict cutoff-time aggregation |
| **4 (Optional)** | **FICO HELOC** | Explainability-focused benchmark (IBM AI Explainability 360 demo) | IBM AIX360 / FICO | 2-year HELOC repayment performance | Optional; dependent on license/access verification |
| **5 (Context)** | **RBI & World Bank Open Data** | Macroeconomic & Indian banking context (NPA trends, credit growth, GDP, inflation) | `rbi.org.in`, `data.rbi.org.in`, `data.worldbank.org` | Aggregate macro indicators | Must NOT be merged into individual borrower rows without valid geo-time alignment |
| **6 (Testing)** | **Synthetic Test Data** | UI demos, API testing, upload & edge-case validation | Python-generated (`SYN_000001`, etc.) | Synthetic / edge-case test records | Never represent as real customers or use to claim real model accuracy |

---

## 6. Functional Requirements

### 6.1 Data Ingestion & Quality Engine
- **FR-01:** Accept CSV and Excel (`.xlsx`) uploads with configurable file-size limits, extension/content verification, and safe parsing (no macro/script execution).
- **FR-02:** Validate required columns, data types, missing values, duplicate rows/IDs, infinite values, impossible ages, negative incomes (where invalid), constant columns, and target label validity.
- **FR-03:** Generate a persistent Dataset Profile, checksum/fingerprint, and Data Quality Report visible in the UI. Never silently drop rows or columns without logging.

### 6.2 Data Science & Machine Learning Engine
- **FR-04:** Perform reproducible preprocessing via Scikit-learn `Pipeline` and `ColumnTransformer` fitted **strictly on training folds** to prevent data leakage.
- **FR-05:** Support documented EDA covering target imbalance, distributions (age, income, debt ratio, utilization), delinquency history, correlations, and outliers.
- **FR-06:** Engineer prediction-time-valid features, each documented with name, formula, source columns, business interpretation, missing-value handling, and leakage assessment.
- **FR-07:** Train and benchmark DummyClassifier, Logistic Regression, Decision Tree, Random Forest, XGBoost, and (where justified) LightGBM using stratified CV (and temporal splits when timestamps exist).
- **FR-08:** Evaluate class imbalance strategies (class weights, undersampling, oversampling, SMOTE inside training folds only) against unsampled baselines.
- **FR-09:** Perform hyperparameter tuning (Optuna / RandomizedSearchCV / GridSearchCV) on validation/CV folds, keeping the final holdout test set untouched.
- **FR-10:** Evaluate models using Precision, Recall, F1, Specificity, ROC-AUC, PR-AUC, Confusion Matrix, Brier Score, Calibration Curve, and configurable Business Cost / Threshold Optimization.
- **FR-11:** Support probability calibration (Platt/Sigmoid and Isotonic) fitted on validation data.

### 6.3 Explainability, Segmentation, Fairness & Risk Intelligence
- **FR-12 (SHAP):** Generate global feature importance/summary plots and local per-customer SHAP waterfall/contribution explanations tied to the exact model version.
- **FR-13 (Segmentation):** Run K-Means clustering on scaled behavioral features (excluding IDs), evaluate inertia and Silhouette Score, and assign human-readable segment labels only after inspecting cluster profiles.
- **FR-14 (Fairness):** Audit group-wise sample sizes, precision, recall, FPR, FNR, and selection rates using Fairlearn (where lawful group attributes exist), documenting small-sample and missing-attribute limitations.
- **FR-15 (Risk Intelligence & Early Intervention):** Compute configurable risk bands (Low / Medium / High), surface early-warning indicators, prioritize human review queues, support hypothetical What-If simulations, and record analyst intervention notes/statuses.

### 6.4 Backend, Persistence & MLOps
- **FR-16:** Expose versioned `/api/v1` REST APIs via FastAPI with Pydantic validation, pagination, structured logging, and OpenAPI docs.
- **FR-17:** Persist datasets, customers (anonymized), models, model metrics, predictions, explanations, segments, experiments, interventions, monitoring logs, users, and audit logs in PostgreSQL.
- **FR-18:** Track all training runs, parameters, seeds, metrics, dataset versions, and artifacts in MLflow; enforce Champion-Challenger governance states (`Candidate`, `Validated`, `Approved`, `Archived`).
- **FR-19:** Monitor feature drift, prediction drift, and attribution drift (PSI, KS test, Jensen-Shannon divergence) and delayed-label performance when actual outcomes arrive.

### 6.5 Frontend Dashboard (15 Required Pages / Views)
1. Executive Dashboard
2. Dataset Management
3. Data Quality & Profiling
4. Exploratory Data Analysis
5. Feature Engineering
6. Model Training & Comparison
7. Model Evaluation
8. Customer Risk Prediction
9. Explainable AI (Global & Local SHAP)
10. Customer Segmentation
11. Fairness & Bias Analysis
12. Early Intervention Center
13. Model Monitoring
14. Experiment Tracking & Model Registry
15. Documentation & Model Card

*(Note: Initial prototyping may use Streamlit for rapid Data Science iteration, while the final production UI specification targets Next.js App Router + React + TypeScript + Tailwind CSS + shadcn/ui + Recharts.)*

---

## 7. Non-Functional Requirements

- **NFR-01 (Reproducibility):** Fixed random seeds, versioned dataset fingerprints, saved Scikit-learn pipelines, and MLflow run IDs for every experiment.
- **NFR-02 (Security & Privacy):** No real bank account numbers, government IDs, or PII; anonymized IDs only; `.env` secrets management; ORM parameterized queries; sanitized error responses; no sensitive data in logs or public repos.
- **NFR-03 (UI/UX & Accessibility):** Clean, light-mode fintech design by default; keyboard navigation; readable contrast; color + text labels for risk bands; explicit loading, empty, success, warning, and error states.
- **NFR-04 (Performance & Reliability):** Long-running training jobs must not block synchronous HTTP requests (CLI-based initially or background job queue); CPU-compatible baseline/tree models without requiring an NVIDIA GPU.
- **NFR-05 (Testability):** Automated Pytest (data, ML, API, DB), Vitest/Playwright (frontend), and end-to-end integration tests without mocked predictions in the integrated workflow.

---

## 8. Competitive Positioning & Differentiation

Based on public documentation of **SAS Risk Modeling**, **Experian PowerCurve**, **Google Cloud Vertex AI**, and **IBM AI Explainability 360**, enterprise platforms emphasize the full lifecycle from data prep and explainability to governance and drift monitoring. FinSight AI 2.0 does not claim to outperform commercial enterprise suites; instead, its defensible portfolio differentiation is:
1. Transparent, open-source, end-to-end implementation.
2. Reproducible dataset-to-model workflow across multiple independent public benchmarks.
3. Integrated local/global SHAP explainability, probability calibration, and Fairlearn auditing.
4. Traceable model versioning (MLflow + PostgreSQL) and drift monitoring.
5. Human-reviewed early intervention workflow with clear ethical guardrails.

---

## 9. Release Milestones & Acceptance Criteria

The project follows **10 structured milestones (Milestone 0 to Milestone 9)** over a recommended **6-week roadmap**:
- **Milestone 0:** Audit & Final Requirements (approval gate before coding)
- **Milestone 1:** Dataset Acquisition & Understanding
- **Milestone 2:** Data Engineering & EDA
- **Milestone 3:** Feature Engineering & Baseline ML
- **Milestone 4:** Advanced Model Development (RF, XGBoost, LightGBM, Tuning, Calibration, Thresholds)
- **Milestone 5:** Explainability, Segmentation & Fairness
- **Milestone 6:** Backend (FastAPI) & Database (PostgreSQL)
- **Milestone 7:** UI/UX & Frontend Dashboard
- **Milestone 8:** MLOps, Drift Monitoring, Docker & CI/CD
- **Milestone 9:** Final Release, Documentation, Model Card & Interview Prep

**Release Acceptance:** FinSight AI 2.0 is complete only when all Data Science, Backend, Frontend/UX, MLOps, Security, Testing, and Documentation acceptance criteria pass end-to-end with verified, non-fabricated metrics.
