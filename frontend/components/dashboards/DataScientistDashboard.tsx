"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Download,
  FlaskConical,
  PlayCircle,
  ShieldCheck,
  Sliders,
  TrendingUp,
  UploadCloud,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { OverviewResponse } from "@/types/api";
import { friendlyFeatureName, friendlyModelName } from "@/lib/labels";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { ChartCard } from "@/components/ui/ChartCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ColumnDef, DataTable } from "@/components/ui/DataTable";
import { DefaultClassProportionPanel, ModelRocComparisonPanel } from "@/components/charts/DashboardCharts";

type ExperimentRow = OverviewResponse["recent_experiments"][number];

const EXPERIMENT_COLUMNS: ColumnDef<ExperimentRow>[] = [
  { key: "run", header: "Run", render: (r) => <span className="font-mono text-xs">EXP-{r.id}</span> },
  { key: "algo", header: "Algorithm", render: (r) => <span className="font-medium text-xs">{friendlyModelName(r.algorithm)}</span> },
  { key: "ver", header: "Version", render: (r) => <span className="font-mono text-xs">v{r.version}</span> },
  {
    key: "roc",
    header: "Holdout ROC-AUC",
    align: "right",
    render: (r) => <span className="font-semibold text-xs">{r.roc_auc !== null ? `${(r.roc_auc * 100).toFixed(1)}%` : "—"}</span>,
  },
  { key: "status", header: "Governance", render: (r) => <StatusBadge label={r.status} /> },
];

interface DataScientistDashboardProps {
  data: OverviewResponse;
  onExportReport: () => void;
}

export function DataScientistDashboard({ data, onExportReport }: DataScientistDashboardProps) {
  const {
    kpis,
    holdout_metrics,
    benchmark_models,
    target_distribution,
    data_quality_summary,
    recent_experiments,
    global_importance,
    structured_insights,
  } = data;

  const importanceData = (global_importance || []).map((g) => ({
    name: friendlyFeatureName(g.feature),
    score: Number((g.mean_abs_contribution * 100).toFixed(2)),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Science Lab — Model Performance & Feature Health"
        description="Validate data integrity, benchmark ML algorithms, inspect global SHAP drivers, and track drift alerts."
        meta={
          <>
            <StatusBadge label="Data Scientist Lab" variant="validated" />
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#E5EAF0] text-xs text-[#68778A]">
              Dataset: <strong className="text-[#172538]">{kpis.latest_dataset_name || "None uploaded"}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#E5EAF0] text-xs text-[#68778A]">
              Champion:{" "}
              <strong className="text-[#172538]">
                {kpis.has_trained_model ? `${friendlyModelName(kpis.champion_algorithm || "")} (v${kpis.model_version})` : "Not trained"}
              </strong>
            </span>
            {kpis.model_status && <StatusBadge label={kpis.model_status} />}
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/models?tab=train"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700"
            >
              <PlayCircle className="h-3.5 w-3.5" /> Train Challenger Model
            </Link>
            <Link
              href="/datasets"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E5EAF0] text-xs font-semibold text-[#172538] hover:bg-[#F5F7FA]"
            >
              <UploadCloud className="h-3.5 w-3.5 text-[#3567D4]" /> Upload / Validate CSV
            </Link>
            <button
              onClick={onExportReport}
              disabled={!kpis.total_datasets}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E5EAF0] text-xs font-semibold text-[#172538] hover:bg-[#F5F7FA] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Export Metrics
            </button>
          </div>
        }
      />

      {/* 5 Technical Validation & MLOps KPIs */}
      <section aria-label="ML Validation KPIs" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          label="Holdout ROC-AUC"
          value={kpis.holdout_roc_auc !== null ? `${(kpis.holdout_roc_auc * 100).toFixed(1)}%` : "—"}
          subtitle={holdout_metrics.brier_score !== undefined ? `Brier calibration: ${holdout_metrics.brier_score}` : "Untouched test split"}
          icon={TrendingUp}
          accent="blue"
        />
        <MetricCard
          label="Holdout PR-AUC"
          value={kpis.holdout_pr_auc !== null ? `${(kpis.holdout_pr_auc * 100).toFixed(1)}%` : "—"}
          subtitle={holdout_metrics.f1_score !== undefined ? `F1 Score: ${holdout_metrics.f1_score}` : "Imbalanced precision-recall"}
          icon={FlaskConical}
          accent="teal"
        />
        <MetricCard
          label="Data Health Score"
          value={kpis.data_quality_score !== null ? `${kpis.data_quality_score}%` : "—"}
          subtitle={`${data_quality_summary.missing_values_count ?? 0} missing cell(s) detected`}
          icon={ShieldCheck}
          accent="positive"
        />
        <MetricCard
          label="Decision Cutoff"
          value={kpis.chosen_threshold !== null ? `${(kpis.chosen_threshold * 100).toFixed(0)}%` : "—"}
          subtitle="Cost-optimized probability threshold"
          icon={Sliders}
          accent="navy"
        />
        <MetricCard
          label="PSI Drift Alerts"
          value={kpis.drift_alerts}
          subtitle="Features shifted vs reference cohort"
          icon={Activity}
          accent={kpis.drift_alerts > 0 ? "warning" : "positive"}
        />
      </section>

      {/* Row 1: ROC Algorithm Benchmark + Target Class Balance */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          className="lg:col-span-7"
          title="Multi-Algorithm ROC Benchmark"
          description="Stratified cross-validation ROC comparison across all candidate model architectures."
          action={
            <Link href="/models" className="text-xs font-semibold text-[#3567D4] hover:underline">
              Full Curves & Calibration
            </Link>
          }
        >
          <ModelRocComparisonPanel models={benchmark_models} />
        </ChartCard>

        <ChartCard
          className="lg:col-span-5"
          title="Training Target Distribution"
          description="Observed delinquency vs non-delinquency labels in the active dataset."
          action={
            <Link href="/datasets?tab=eda" className="text-xs font-semibold text-[#3567D4] hover:underline">
              Inspect EDA
            </Link>
          }
        >
          <DefaultClassProportionPanel data={target_distribution} />
        </ChartCard>
      </section>

      {/* Row 2: Global SHAP Feature Attribution + Data Quality 2x2 Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          className="lg:col-span-7"
          title="Global Top Risk Drivers (Mean |Contribution|)"
          description="Average percentage-point impact of top features on predicted default risk across sampled borrowers."
        >
          {importanceData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#68778A]">
              Train a model to inspect global feature attribution.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={importanceData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#68778A" }} unit="%" />
                  <YAxis type="category" dataKey="name" width={165} tick={{ fontSize: 11, fill: "#172538" }} />
                  <Tooltip formatter={(v: any) => [`${v}% avg shift`, "Importance"]} />
                  <Bar dataKey="score" fill="#3567D4" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <div className="lg:col-span-5 bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-[#172538]">Dataset Ingestion Diagnostics</h3>
              <p className="text-xs text-[#68778A] mt-0.5">Schema, completeness, and duplicate audit on latest dataset.</p>
            </div>
            <StatusBadge
              label={data_quality_summary.status || "Pending"}
              variant={data_quality_summary.status === "Passed" ? "passed" : "medium"}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
              <div className="text-[#68778A]">Schema Consistency</div>
              <div className="text-xl font-bold text-[#172538] mt-1">
                {data_quality_summary.schema_consistency_pct ?? "—"}%
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
              <div className="text-[#68778A]">Missing Values</div>
              <div className="text-xl font-bold text-[#172538] mt-1">
                {data_quality_summary.missing_values_count ?? 0}{" "}
                <span className="text-xs font-normal text-[#68778A]">({data_quality_summary.missing_values_pct ?? 0}%)</span>
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
              <div className="text-[#68778A]">Duplicate Rows</div>
              <div className="text-xl font-bold text-[#172538] mt-1">{data_quality_summary.duplicate_records ?? 0}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
              <div className="text-[#68778A]">Invalid Fields</div>
              <div className="text-xl font-bold text-[#172538] mt-1">{data_quality_summary.invalid_types_count ?? 0}</div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-[#E5EAF0] text-xs">
            <Link href="/datasets?tab=quality" className="font-semibold text-[#3567D4] hover:underline inline-flex items-center gap-1">
              Open Quality Report <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/monitoring" className="font-semibold text-[#168C83] hover:underline inline-flex items-center gap-1">
              Run Drift Check <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Row 3: Experiment Registry + Computed Data Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-[#172538]">Recent ML Experiment Runs</h3>
              <p className="text-xs text-[#68778A]">Note: New challenger models remain in Validated/Candidate state until Manager sign-off.</p>
            </div>
            <Link href="/models?tab=versions" className="inline-flex items-center gap-1 text-xs font-semibold text-[#3567D4] hover:underline">
              Versions <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <DataTable columns={EXPERIMENT_COLUMNS} rows={recent_experiments} emptyMessage="No experiments trained yet." />
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card space-y-3">
          <h3 className="text-[15px] font-semibold text-[#172538] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#168C83]" /> Statistical Findings
          </h3>
          {structured_insights.length === 0 ? (
            <p className="text-xs text-[#68778A]">Upload labeled records and train a model to compute empirical insights.</p>
          ) : (
            structured_insights.map((ins) => (
              <div key={ins.title} className="p-3.5 rounded-xl bg-[#F5F7FA] border border-[#E5EAF0]">
                <div className="text-xs font-semibold text-[#3567D4] mb-1">{ins.title}</div>
                <p className="text-xs text-[#172538] leading-relaxed">{ins.body}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
