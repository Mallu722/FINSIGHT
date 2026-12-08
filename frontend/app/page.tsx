"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Layers,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";

interface OverviewData {
  kpis: {
    total_customers: number;
    total_datasets: number;
    total_predictions: number;
    total_interventions: number;
    has_trained_model: boolean;
    model_version: string | null;
    champion_algorithm: string | null;
    holdout_roc_auc: number | null;
    holdout_pr_auc: number | null;
    drift_alerts: number;
  };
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
    brier_score?: number;
    confusion_matrix?: { tn: number; fp: number; fn: number; tp: number };
  };
}

export default function ExecutiveDashboard() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<OverviewData>("/overview")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-800">
        <h2 className="font-semibold text-base mb-1">Backend Connection Error</h2>
        <p className="text-sm">{error}. Ensure FastAPI is running on port 8000.</p>
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-slate-600 py-12">Loading your FinSight AI workspace...</div>;
  }

  const { kpis, segments, holdout_metrics } = data;
  const cm = holdout_metrics.confusion_matrix;

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Executive Risk Overview</h1>
          <p className="text-sm text-slate-600">
            Live database telemetry from your uploaded datasets, trained models, and analyst reviews.
          </p>
        </div>
        {kpis.has_trained_model ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 shadow-sm">
            <CheckCircle2 className="h-4 w-4 text-teal-600" />
            Champion: <strong className="text-slate-900">{kpis.champion_algorithm}</strong> (v{kpis.model_version})
          </span>
        ) : (
          <Link
            href="/datasets"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-blue-700 shadow-sm"
          >
            Start: Upload Dataset <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </header>

      {/* Onboarding Checklist shown until dataset & model are ready */}
      {(!kpis.has_trained_model || kpis.total_datasets === 0) && (
        <section className="bg-white rounded-xl border border-blue-200 p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Workspace Onboarding Checklist
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Complete these steps with your own financial data — no dummy data is pre-loaded.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/datasets" className="p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-slate-50/60 transition">
              <div className="text-xs font-semibold text-blue-700 mb-1">
                Step 1 {kpis.total_datasets > 0 ? "✓ Completed" : "• Pending"}
              </div>
              <div className="font-semibold text-sm text-slate-900">Upload CSV / Excel Dataset</div>
              <p className="text-xs text-slate-600 mt-1">
                Validate schema, inspect data quality, and generate interactive EDA charts.
              </p>
            </Link>

            <Link href="/models" className="p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-slate-50/60 transition">
              <div className="text-xs font-semibold text-blue-700 mb-1">
                Step 2 {kpis.has_trained_model ? "✓ Completed" : "• Pending"}
              </div>
              <div className="font-semibold text-sm text-slate-900">Train & Calibrate Models</div>
              <p className="text-xs text-slate-600 mt-1">
                Benchmark Logistic Regression, RF, Decision Tree & Gradient Boosting.
              </p>
            </Link>

            <Link href="/customers" className="p-4 rounded-xl border border-slate-200 hover:border-blue-400 bg-slate-50/60 transition">
              <div className="text-xs font-semibold text-blue-700 mb-1">
                Step 3 {kpis.total_predictions > 0 ? "✓ Active" : "• Ready After Step 2"}
              </div>
              <div className="font-semibold text-sm text-slate-900">Score Borrowers & XAI</div>
              <p className="text-xs text-slate-600 mt-1">
                Inspect delinquency probabilities, local feature explanations & log reviews.
              </p>
            </Link>
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Holdout ROC-AUC</span>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {kpis.holdout_roc_auc !== null ? kpis.holdout_roc_auc.toFixed(4) : "—"}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            PR-AUC: {kpis.holdout_pr_auc !== null ? kpis.holdout_pr_auc.toFixed(4) : "Train model"}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Stored Customers</span>
            <Database className="h-4 w-4 text-teal-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{kpis.total_customers}</p>
          <p className="text-xs text-slate-500 mt-1">Uploaded Datasets: {kpis.total_datasets}</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Saved Predictions</span>
            <Layers className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{kpis.total_predictions}</p>
          <p className="text-xs text-slate-500 mt-1">Analyst Interventions: {kpis.total_interventions}</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Drift Alerts (PSI)</span>
            {kpis.drift_alerts > 0 ? (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-teal-600" />
            )}
          </div>
          <p className="text-2xl font-bold text-slate-900">{kpis.drift_alerts}</p>
          <p className="text-xs text-slate-500 mt-1">
            {kpis.drift_alerts === 0 ? "No active PSI drift alerts" : "Review monitoring tab"}
          </p>
        </div>
      </section>

      {kpis.has_trained_model && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              Customer Behavioral Segments (K-Means)
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Computed from your uploaded training dataset.
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={segments}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip />
                  <Bar dataKey="customer_count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900 mb-1">Holdout Test Summary</h2>
            <p className="text-xs text-slate-500 mb-4">
              Evaluated once on untouched holdout split (threshold={holdout_metrics.threshold}).
            </p>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Recall (Sensitivity)</dt>
                <dd className="font-semibold text-slate-900">{holdout_metrics.recall}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Precision</dt>
                <dd className="font-semibold text-slate-900">{holdout_metrics.precision}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">F1-Score</dt>
                <dd className="font-semibold text-slate-900">{holdout_metrics.f1_score}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Brier Score</dt>
                <dd className="font-semibold text-slate-900">{holdout_metrics.brier_score}</dd>
              </div>
            </dl>
            {cm && (
              <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2 text-center text-xs">
                <div className="bg-emerald-50 text-emerald-800 rounded-lg p-2">
                  <div className="font-bold text-base">{cm.tn}</div>
                  <div>True Neg</div>
                </div>
                <div className="bg-amber-50 text-amber-800 rounded-lg p-2">
                  <div className="font-bold text-base">{cm.fp}</div>
                  <div>False Pos</div>
                </div>
                <div className="bg-red-50 text-red-800 rounded-lg p-2">
                  <div className="font-bold text-base">{cm.fn}</div>
                  <div>False Neg</div>
                </div>
                <div className="bg-blue-50 text-blue-800 rounded-lg p-2">
                  <div className="font-bold text-base">{cm.tp}</div>
                  <div>True Pos</div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
