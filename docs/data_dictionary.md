# Data Dictionary — FinSight AI 2.0

## 1. Primary Dataset: Give Me Some Credit (`cs-training.csv`)

**Target Variable:**
| Column | Type | Values | Official Definition |
| :--- | :--- | :--- | :--- |
| `SeriousDlqin2yrs` | `int64` | `0`, `1` | Person experienced 90 days past due delinquency or worse within the next 2 years (`1` = Yes, `0` = No). |

**Identifier (Excluded from Model Features):**
| Column | Type | Notes |
| :--- | :--- | :--- |
| `Unnamed: 0` (row index) | `int64` | Borrower row index in CSV; must be excluded from predictive features. |

**Predictive Feature Candidates (10 Columns):**
| Column | Expected Type | Meaning | Known Quality Notes to Inspect |
| :--- | :--- | :--- | :--- |
| `RevolvingUtilizationOfUnsecuredLines` | `float64` | Total balance on credit cards and personal lines of credit (except real estate and no-installment debt) divided by the sum of credit limits. | Can contain extreme values > 1.0 (or > 100) due to data entry/limit edge cases. |
| `age` | `int64` | Age of borrower in years. | Inspect for impossible values (e.g., `0` or `< 18`). |
| `NumberOfTime30-59DaysPastDueNotWorse` | `int64` | Number of times borrower has been 30–59 days past due but no worse in the last 2 years. | Inspect for sentinel codes such as `96` or `98`. |
| `DebtRatio` | `float64` | Monthly debt payments, alimony, living costs divided by monthly gross income. | When `MonthlyIncome` is missing/0, `DebtRatio` may reflect raw debt amount rather than a ratio. |
| `MonthlyIncome` | `float64` | Monthly income. | Known to have ~19.8% missing values in `cs-training.csv`; verify exact count during Milestone 2. |
| `NumberOfOpenCreditLinesAndLoans` | `int64` | Number of open loans (installment like car loan or mortgage) and lines of credit (e.g., credit cards). | Non-negative integer. |
| `NumberOfTimes90DaysLate` | `int64` | Number of times borrower has been 90 days or more past due. | Inspect for sentinel codes (`96`, `98`). |
| `NumberRealEstateLoansOrLines` | `int64` | Number of mortgage and real estate loans including home equity lines of credit. | Non-negative integer. |
| `NumberOfTime60-89DaysPastDueNotWorse` | `int64` | Number of times borrower has been 60–89 days past due but no worse in the last 2 years. | Inspect for sentinel codes (`96`, `98`). |
| `NumberOfDependents` | `float64` | Number of dependents in family excluding themselves (spouse, children, etc.). | Known to have ~2.6% missing values; verify exact count during Milestone 2. |

---

## 2. Synthetic Test Dataset (`data/synthetic/synthetic_customers_sample.csv`)
Generated deterministically by `ml/data/synthetic_generator.py` for **testing and UI demos only**:
- `customer_id`: `SYN_000001` .. `SYN_000200`
- Mirrors the 10 Give Me Some Credit feature columns + `SeriousDlqin2yrs` (for pipeline smoke tests only).
- Includes intentional edge cases (missing `MonthlyIncome`, missing `NumberOfDependents`, high utilization) in dedicated test fixtures.
