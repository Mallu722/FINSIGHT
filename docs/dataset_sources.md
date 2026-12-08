# Dataset Sources & Acquisition Register — FinSight AI 2.0

**Policy:** Never merge datasets with incompatible targets, populations, or prediction horizons into a single training set. Each dataset is processed in an independent pipeline. Raw competition files must be kept locally in `data/raw/` (git-ignored) and never redistributed publicly without verifying license terms.

---

## 1. Primary Dataset — Give Me Some Credit
- **Role:** Primary supervised delinquency prediction, EDA, feature engineering, model benchmarking, calibration, SHAP, and K-Means segmentation.
- **Official Source:** https://www.kaggle.com/competitions/give-me-some-credit/data
- **Scale:** ~250,000 borrower records across original competition train/test files (`cs-training.csv` ~150,000 rows, `cs-test.csv` ~101,503 rows).
- **Target Variable:** `SeriousDlqin2yrs` (`1` = experienced 90+ days past due delinquency or worse in next 2 years; `0` = not observed).
- **License & Terms:** Subject to Kaggle Competition Rules. Sign in to Kaggle, review and accept competition rules before downloading. Do not assume unrestricted public redistribution rights.
- **Critical Evaluation Note:** `cs-test.csv` does **not** contain target labels. Use only `cs-training.csv` to create stratified Train / Validation / Untouched Holdout Test partitions.
- **Acquisition Steps:**
  1. Sign in to Kaggle and accept rules on the competition page.
  2. Download `cs-training.csv`, `cs-test.csv`, and `Data Dictionary.xls` into `FINSIGHT/data/raw/give_me_some_credit/`.
  3. Run `python -m ml.data.dataset_inspector --input data/raw/give_me_some_credit/cs-training.csv --name give_me_some_credit` to record SHA-256 fingerprint, row/column counts, missing values, and class distribution.

---

## 2. Secondary Independent Validation — UCI Default of Credit Card Clients
- **Role:** Independent cross-dataset generalization experiment (separate pipeline).
- **Official Source:** https://archive.ics.uci.edu/dataset/350/default+of+credit+card+clients
- **Scale:** 30,000 observations, 23 features.
- **Target Variable:** `default payment next month` (`1` = default, `0` = non-default).
- **License & Terms:** CC BY 4.0 (verify on UCI page at acquisition time).
- **Known Limitations:** Historical credit-card customers in Taiwan; does not represent an Indian lending population or 2-year delinquency horizon.

---

## 3. Advanced Multi-Table Benchmark — Home Credit Default Risk
- **Role:** Advanced relational data engineering, SQL/Pandas joins, cutoff-aware historical aggregation.
- **Official Source:** https://www.kaggle.com/competitions/home-credit-default-risk/data
- **Scale:** ~2.68 GB across 10 files (`application_train.csv`, `bureau.csv`, `bureau_balance.csv`, `previous_application.csv`, `POS_CASH_balance.csv`, `credit_card_balance.csv`, `installments_payments.csv`, etc.).
- **Engineering Note:** Inspect system RAM/disk before loading; use chunked processing or Parquet conversion and strict application-cutoff aggregation to avoid leakage.

---

## 4. Optional Explainability Benchmark — FICO HELOC
- **Role:** Optional separate explainability experiment (stakeholder-specific explanations).
- **Reference:** https://aix360.factsheets.vpc.ibm.com/data
- **Policy:** Use only after confirming current access and license terms; core platform must not depend on it.

---

## 5. Macroeconomic & Indian Financial Context
- **Reserve Bank of India (RBI):** https://www.rbi.org.in/ and https://data.rbi.org.in/ (credit growth, NPA trends, Financial Stability Reports).
- **World Bank Open Data:** https://data.worldbank.org/ (GDP growth, inflation, unemployment, financial inclusion).
- **Policy:** Displayed strictly as aggregate economic context in documentation and dashboards; never merged into individual borrower rows without valid geo-time alignment.

---

## 6. Synthetic Test Data (`data/synthetic/`)
- **Role:** Automated testing (upload, schema validation, edge cases, API/UI integration) and safe public demos.
- **Identifiers:** Clearly prefixed with `SYN_000001`, etc.
- **Policy:** Never represent synthetic records as real borrowers and never use invented synthetic labels to claim real-world model accuracy.
