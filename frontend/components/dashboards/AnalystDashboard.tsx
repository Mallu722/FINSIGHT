"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Users,
} from "lucide-react";
import { OverviewResponse } from "@/types/api";
import { friendlyModelName, riskPlainMeaning } from "@/lib/labels";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { ChartCard } from "@/components/ui/ChartCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RiskBucketBarChart, SegmentProgressBarsPanel } from "@/components/charts/DashboardCharts";

interface AnalystDashboardProps {
  data: OverviewResponse;
  recentReviews: any[];
  onExportReport: () => void;
}

export function AnalystDashboard({ data, recentReviews, onExportReport }: AnalystDashboardProps) {
  const { kpis, risk_buckets, segments, priority_customers, team_review_summary } = data;
  const openQueueCount = (team_review_summary?.pending_count || 0) + (team_review_summary?.in_progress_count || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Risk Analyst Desk — Daily Borrower Queue"
        description="Inspect high-risk borrowers first, review plain-English warning reasons, and log follow-up decisions."
        meta={
          <>
            <StatusBadge label="Risk Analyst Workspace" variant="candidate" />
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#E5EAF0] text-xs text-[#68778A]">
              Portfolio: <strong className="text-[#172538]">{kpis.latest_dataset_name || "None loaded"}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#E5EAF0] text-xs text-[#68778A]">
              Scoring Model:{" "}
              <strong className="text-[#172538]">
                {kpis.has_trained_model ? `${friendlyModelName(kpis.champion_algorithm || "")} (v${kpis.model_version})` : "Waiting for Data Scientist"}
              </strong>
            </span>
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/customers"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700"
            >
              <Users className="h-3.5 w-3.5" /> Check Customer Risk
            </Link>
            <Link
              href="/interventions"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E5EAF0] text-xs font-semibold text-[#172538] hover:bg-[#F5F7FA]"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-[#168C83]" /> Open Team Queue
            </Link>
            <button
              onClick={onExportReport}
              disabled={!kpis.total_datasets}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E5EAF0] text-xs font-semibold text-[#172538] hover:bg-[#F5F7FA] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Export
            </button>
          </div>
        }
      />

      {/* 4 Daily Decision KPIs tailored to Risk Analyst */}
      <section aria-label="Analyst Queue KPIs" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Borrowers to Monitor"
          value={kpis.total_customers.toLocaleString()}
          subtitle={`Loaded from ${kpis.latest_dataset_name || "portfolio"}`}
          icon={Users}
          accent="navy"
        />
        <MetricCard
          label="Need Urgent Review"
          value={kpis.high_risk_customers !== null ? kpis.high_risk_customers.toLocaleString() : "—"}
          subtitle="Borrowers flagged at >=55% risk"
          icon={AlertTriangle}
          accent="critical"
        />
        <MetricCard
          label="Open Follow-Up Cases"
          value={openQueueCount}
          subtitle="Pending Review or In Progress in queue"
          icon={Clock}
          accent="warning"
        />
        <MetricCard
          label="Completed Reviews"
          value={team_review_summary?.reviewed_count ?? 0}
          subtitle={`Out of ${team_review_summary?.total_reviews ?? 0} logged reviews`}
          icon={CheckCircle2}
          accent="positive"
        />
      </section>

      {/* Priority High-Risk Borrowers Queue */}
      <section className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5EAF0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#172538]">Priority Borrowers Requiring Review</h2>
            <p className="text-xs text-[#68778A]">Sorted highest delay risk first — click any borrower to see plain-English SHAP reasons and record a decision.</p>
          </div>
          <Link href="/customers" className="inline-flex items-center gap-1 text-xs font-semibold text-[#3567D4] hover:underline">
            View All Borrowers <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {!priority_customers || priority_customers.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#68778A]">
            No scored borrowers available yet. Ask your Data Scientist to upload a dataset and train a model.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
                <tr>
                  <th className="px-5 py-3">Loan ID</th>
                  <th className="px-5 py-3 text-right">Risk Score</th>
                  <th className="px-5 py-3">Priority Level</th>
                  <th className="px-5 py-3">Customer Group</th>
                  <th className="px-5 py-3">Main Warning Flag</th>
                  <th className="px-5 py-3">Queue Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0]">
                {priority_customers.map((c) => (
                  <tr key={c.customer_id} className="hover:bg-[#F5F7FA]">
                    <td className="px-5 py-3 font-mono font-semibold text-[#172538]">{c.customer_id}</td>
                    <td className="px-5 py-3 text-right font-bold text-[#172538] tabular-nums">
                      {(c.probability * 100).toFixed(1)}%
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge
                        label={riskPlainMeaning(c.risk_band)}
                        variant={c.risk_band.toLowerCase() as "low" | "medium" | "high"}
                      />
                    </td>
                    <td className="px-5 py-3 text-[#68778A]">{c.segment_label || "General"}</td>
                    <td className="px-5 py-3 text-[#172538] max-w-xs truncate">
                      {c.early_warning_indicators?.[0] || "Standard financial profile"}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge
                        label={c.review_status}
                        variant={c.review_status === "Reviewed" ? "approved" : c.review_status === "In Progress" ? "candidate" : "neutral"}
                      />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/customers/${encodeURIComponent(c.customer_id)}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#3567D4] hover:underline"
                      >
                        Inspect Why <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Row 2: Risk Distribution & Customer Groups */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          className="lg:col-span-7"
          title="Risk Spread Across Branch Portfolio"
          description="How borrowers distribute from Safe (0–20%) to High Risk (60–100%)."
        >
          <RiskBucketBarChart buckets={risk_buckets} />
        </ChartCard>

        <ChartCard
          className="lg:col-span-5"
          title="Borrower Behavior Groups"
          description="Clusters grouped by credit usage and repayment behavior."
          action={
            <Link href="/segmentation" className="text-xs font-semibold text-[#3567D4] hover:underline">
              Explore Groups
            </Link>
          }
        >
          <SegmentProgressBarsPanel segments={segments} />
        </ChartCard>
      </section>

      {/* Row 3: Recent Team Review Decisions */}
      <section className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-[#168C83]" />
            <h3 className="text-[15px] font-semibold text-[#172538]">Recent Branch Review Decisions</h3>
          </div>
          <Link href="/interventions" className="inline-flex items-center gap-1 text-xs font-semibold text-[#3567D4] hover:underline">
            Update Queue <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {recentReviews.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#68778A]">No branch reviews logged yet.</div>
        ) : (
          <div className="divide-y divide-[#E5EAF0]">
            {recentReviews.slice(0, 6).map((rev) => (
              <div key={rev.id} className="px-6 py-3 flex items-center justify-between gap-3 text-xs hover:bg-[#F5F7FA]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link href={`/customers/${encodeURIComponent(rev.customer_id)}`} className="font-mono font-semibold text-[#3567D4] hover:underline">
                      {rev.customer_id}
                    </Link>
                    <span className="text-[#172538] font-medium truncate">{rev.proposed_action}</span>
                  </div>
                  <div className="text-[11px] text-[#68778A] mt-0.5">
                    Reviewer: <strong className="text-[#172538]">{rev.reviewer}</strong> • {rev.outcome}
                  </div>
                </div>
                <StatusBadge
                  label={rev.review_status}
                  variant={rev.review_status === "Reviewed" ? "approved" : rev.review_status === "In Progress" ? "candidate" : "medium"}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
