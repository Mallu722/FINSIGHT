/**
 * Plain-English labels and everyday explanations so Tier-2 / Tier-3 branch users
 * and non-technical reviewers can understand every credit risk metric effortlessly.
 */

export const FEATURE_LABELS: Record<string, { label: string; hint: string }> = {
  RevolvingUtilizationOfUnsecuredLines: {
    label: "Credit Card Limit Used (%)",
    hint: "How much of available credit card / credit line is currently used.",
  },
  age: {
    label: "Borrower Age (Years)",
    hint: "Age of the primary borrower.",
  },
  "NumberOfTime30-59DaysPastDueNotWorse": {
    label: "Late Payments (1–2 Months)",
    hint: "Times a bill was paid 30 to 59 days after the due date.",
  },
  DebtRatio: {
    label: "Monthly Debt vs Income Ratio",
    hint: "Monthly loan & living obligations divided by monthly income.",
  },
  MonthlyIncome: {
    label: "Monthly Income",
    hint: "Reported gross monthly earnings.",
  },
  NumberOfOpenCreditLinesAndLoans: {
    label: "Active Loans & Credit Cards",
    hint: "Total number of currently open loan and credit accounts.",
  },
  NumberOfTimes90DaysLate: {
    label: "Serious Delays (3+ Months Late)",
    hint: "Times a payment was delayed 90 days or more.",
  },
  NumberRealEstateLoansOrLines: {
    label: "Home & Property Loans",
    hint: "Active mortgage or property-backed credit lines.",
  },
  "NumberOfTime60-89DaysPastDueNotWorse": {
    label: "Late Payments (2–3 Months)",
    hint: "Times a bill was paid 60 to 89 days past due.",
  },
  NumberOfDependents: {
    label: "Family Dependents",
    hint: "Number of family members financially supported by the borrower.",
  },
};

export function friendlyFeatureName(raw: string): string {
  return FEATURE_LABELS[raw]?.label || raw;
}

export function friendlyModelName(raw: string): string {
  const map: Record<string, string> = {
    logistic_regression: "Logistic Regression (Balanced)",
    logistic_regression_smote: "Logistic Regression (SMOTE Balanced)",
    decision_tree: "Decision Tree",
    random_forest: "Random Forest Ensemble",
    hist_gradient_boosting: "Gradient Boosting (HistGBM)",
    xgboost: "XGBoost Classifier",
    dummy_most_frequent: "Baseline Majority Rule",
  };
  return map[raw] || raw;
}

export function riskPlainMeaning(band: string): string {
  const b = band?.toLowerCase();
  if (b === "high") return "Needs Manager Review";
  if (b === "medium") return "Check Payment Details";
  if (b === "low") return "Healthy / Low Risk";
  return "Pending Score";
}
