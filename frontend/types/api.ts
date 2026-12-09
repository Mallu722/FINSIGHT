export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  organization: string;
  role: "Risk Analyst" | "Data Scientist" | "Manager" | string;
  created_at: string;
}

export interface OverviewKPIs {
  total_customers: number;
  high_risk_customers: number | null;
  average_predicted_risk: number | null;
  total_datasets: number;
  total_predictions: number;
  total_interventions: number;
  data_quality_score: number | null;
  has_trained_model: boolean;
  model_version: string | null;
  model_status: string | null;
  champion_algorithm: string | null;
  chosen_threshold: number | null;
  holdout_roc_auc: number | null;
  holdout_pr_auc: number | null;
  drift_alerts: number;
  latest_dataset_name: string | null;
  latest_dataset_status: string | null;
  last_updated: string | null;
}

export interface PriorityCustomerItem {
  customer_id: string;
  probability: number;
  risk_band: string;
  segment_label: string | null;
  early_warning_indicators: string[];
  review_status: string;
}

export interface TeamReviewerStat {
  reviewer: string;
  total: number;
  reviewed: number;
  in_progress: number;
  pending: number;
}

export interface FairnessGroupMetric {
  group: string;
  sample_size: number;
  positive_rate_actual: number;
  selection_rate: number;
  precision: number;
  recall: number;
  false_positive_rate: number;
  false_negative_rate: number;
}

export interface OverviewResponse {
  role: "Risk Analyst" | "Data Scientist" | "Manager" | string;
  organization: string;
  kpis: OverviewKPIs;
  risk_distribution: Array<{ band: string; count: number; key: "Low" | "Medium" | "High" }>;
  risk_buckets: Array<{ bucket: string; count: number; pct: number }>;
  target_distribution: Array<{ label: string; class_value: number; count: number }>;
  segments: Array<{
    segment_id: number;
    label: string;
    customer_count: number;
    share_pct: number;
  }>;
  holdout_metrics: {
    threshold?: number;
    precision?: number;
    recall?: number;
    f1_score?: number;
    specificity?: number;
    roc_auc?: number;
    pr_auc?: number;
    brier_score?: number;
    confusion_matrix?: { tn: number; fp: number; fn: number; tp: number };
  };
  benchmark_models: Array<{
    model_name: string;
    roc_auc: number | null;
    pr_auc: number | null;
    roc_curve: Array<{ fpr: number; tpr: number }>;
  }>;
  data_quality_summary: {
    schema_consistency_pct?: number;
    missing_values_count?: number;
    missing_values_pct?: number;
    duplicate_records?: number;
    invalid_types_count?: number;
    status?: string;
  };
  recent_experiments: Array<{
    id: number;
    name: string;
    algorithm: string;
    version: string;
    dataset_name: string;
    roc_auc: number | null;
    pr_auc: number | null;
    trained_at: string;
    status: string;
  }>;
  insights: string[];
  structured_insights: Array<{ title: string; body: string }>;
  priority_customers: PriorityCustomerItem[];
  team_review_summary: {
    total_reviews: number;
    pending_count: number;
    in_progress_count: number;
    awaiting_approval_count: number;
    reviewed_count: number;
    approved_count: number;
    escalated_count: number;
    pending_approval_cases: Array<{
      id: number;
      customer_id: string;
      proposed_action: string;
      reviewer: string;
      review_status: string;
      notes: string;
      outcome: string;
    }>;
    by_reviewer: TeamReviewerStat[];
  };
  global_importance: Array<{ feature: string; mean_abs_contribution: number }>;
  fairness_summary: {
    groups: FairnessGroupMetric[];
    demographic_parity_difference: number | null;
    warnings: string[];
    limitations: string | null;
  };
  pending_models: Array<{
    id: number;
    name: string;
    algorithm: string;
    version: string;
    status: string;
    roc_auc: number | null;
    trained_at: string;
  }>;
  audit_preview: Array<{
    id: number;
    action: string;
    details: string;
    created_at: string;
  }>;
}
