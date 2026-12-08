# Competitor & Reference Platform Analysis — FinSight AI 2.0

**Research Date:** 2026-12-09  
**Scope Note:** Based strictly on publicly available product documentation. FinSight AI 2.0 is an open-source portfolio platform and does not claim to outperform commercial enterprise platforms overall.

| Capability | SAS Risk Modeling | Experian PowerCurve | Google Cloud Vertex AI | FinSight AI 2.0 (Implemented Scope) |
| :--- | :--- | :--- | :--- | :--- |
| Credit Risk Analytics | Enterprise suite | Decisioning & strategies | Buildable on cloud | Yes (Benchmarking + Calibration + Cost Thresholding) |
| Model Explainability | SHAP / LIME | Explainable decisions | Feature attributions | Yes (Global + Local Feature Contributions) |
| Drift & Monitoring | Governance & backtesting | Lifecycle monitoring | Skew & drift monitoring | Yes (PSI & KS Feature Drift) |
| Customer Segmentation | Modeling suite | Decision strategies | Custom build | Yes (K-Means + Silhouette Profiling) |
| Human Intervention Workflow | Governance workflows | Customer decisioning | Custom build | Yes (Human-Reviewed Early Intervention Queue) |

### Defensible Portfolio Differentiators
1. **Transparent Open-Source Pipeline:** Full end-to-end reproducibility from raw ingestion to FastAPI serving.
2. **Leakage-Free & Calibrated Evaluation:** Stratified holdout splits, PR-AUC for class imbalance, Platt/Isotonic calibration, and business-cost thresholding.
3. **Built-In Governance:** Model Card, Fairlearn-style age-band disparity auditing, and strict human-in-the-loop guardrails.
