# Model Card — FinSight AI Credit Risk Platform

## 1. Model Details
- **Platform:** FinSight AI 2.0 (User-Trained Models Stored in Database Registry)
- **Supported Algorithms:** `LogisticRegression` (balanced & SMOTE), `DecisionTreeClassifier`, `RandomForestClassifier`, `HistGradientBoostingClassifier`, and `XGBClassifier` (when installed)
- **Calibration Options:** `Sigmoid` (Platt scaling) and `Isotonic` regression fitted on validation folds
- **Threshold Selection:** Optimized on validation predictions via configurable business-cost assumptions (`Cost_FN`, `Cost_FP`, `Cost_Review`)

## 2. Intended & Prohibited Uses
- **Intended Use:** Research, portfolio demonstration, and human-in-the-loop early delinquency risk prioritization.
- **Prohibited Use:** Automated loan approval/rejection, credit denial, automated borrower outreach, or deployment on real borrowers without local regulatory validation.

## 3. Evaluation Protocol
- Every user-uploaded dataset is split into **60% Train / 20% Validation / 20% Untouched Holdout Test** using stratified sampling.
- Preprocessing (`SimpleImputer` + `RobustScaler`) and `SMOTE` (when benchmarked) are fitted **strictly on training folds** to prevent data leakage.
- Final metrics (`ROC-AUC`, `PR-AUC`, `Recall`, `Precision`, `F1-Score`, `Specificity`, `Brier Score`, and `Confusion Matrix`) are computed once on the untouched holdout partition and stored per model version in the `models` database table.

## 4. Known Limitations
- Public benchmark datasets (Give Me Some Credit, UCI Credit Card Default) do not establish real-world lending performance in India.
- Fairness audit inspects group-wise error rates across age bands; full protected demographic attributes are unavailable in the standard schema.
- Local feature contributions and What-If simulations explain model score sensitivity, not causal proof of default.
