"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { OverviewResponse } from "@/types/api";
import { friendlyModelName } from "@/lib/labels";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { ChartCard } from "@/components/ui/ChartCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RiskBucketBarChart } from "@/components/charts/DashboardCharts";

interface ManagerDashboardProps {
  data: OverviewResponse;
  onExportReport: () => void;
}

export function ManagerDashboard({ data, onExportReport }: ManagerDashboardProps) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [busyCaseId, setBusyCaseId] = useState<number | null>(null);
  const [govMsg, setGovMsg] = useState<string | null>(null);
  const [govErr, setGovErr] = useState<string | null>(null);

  const {
    kpis,
    risk_buckets,
    team_review_summary,
    fairness_summary,
    pending_models,
    audit_preview,
  } = data;

  const totalRev = team_review_summary?.total_reviews || 0;
  const doneRev = team_review_summary?.reviewed_count || 0;
  const completionPct = totalRev > 0 ? Math.round((doneRev / totalRev) * 100) : 0;
  const pendingCases = team_review_summary?.pending_approval_cases || [];

  const handleCaseDecision = async (caseId: number, status: "Approved" | "Pending Review") => {
    setBusyCaseId(caseId);
    setGovErr(null);
    setGovMsg(null);
    try {
      await apiFetch(`/interventions/${caseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          review_status: status,
          outcome: status === "Approved" ? "Approved by Manager" : "Returned for Analyst Revision",
        }),
      });
      setGovMsg(`Customer review case #${caseId} marked ${status}. Audit log updated.`);
      queryClient.invalidateQueries();
    } catch (err: any) {
      setGovErr(err.message || "Could not update case status.");
    } finally {
      setBusyCaseId(null);
    }
  };

  const handleModelSignOff = async (modelId: number, statusValue: "Approved" | "Archived") => {
    setBusyId(modelId);
    setGovErr(null);
    setGovMsg(null);
    try {
      const res = await apiFetch<{ version: string; status: string }>(
        `/models/${modelId}/status?status_value=${statusValue}`,
        { method: "PATCH" }
      );
      setGovMsg(`Model v${res.version} marked as ${res.status}. Audit log updated.`);
      queryClient.invalidateQueries();
    } catch (err: any) {
      setGovErr(err.message || "Could not update model status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manager Governance — Oversight, Sign-Off & Team SLA"
        description="Approve validated ML models for branch use, monitor analyst review completion, and audit fairness parity."
        meta={
          <>
            <StatusBadge label="Manager Governance Mode" variant="approved" />
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#E5EAF0] text-xs text-[#68778A]">
              Active Model:{" "}
              <strong className="text-[#172538]">
                {kpis.has_trained_model ? `${friendlyModelName(kpis.champion_algorithm || "")} (v${kpis.model_version})` : "None"}
              </strong>
            </span>
            {kpis.model_status && <StatusBadge label={kpis.model_status} />}
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/models?tab=versions"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Model Governance
            </Link>
            <Link
              href="/monitoring"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E5EAF0] text-xs font-semibold text-[#172538] hover:bg-[#F5F7FA]"
            >
              <Activity className="h-3.5 w-3.5 text-[#168C83]" /> Audit Logs
            </Link>
            <button
              onClick={onExportReport}
              disabled={!kpis.total_datasets}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E5EAF0] text-xs font-semibold text-[#172538] hover:bg-[#F5F7FA] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Export Report
            </button>
          </div>
        }
      />

      {govMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#198754] font-medium flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {govMsg}
        </div>
      )}
      {govErr && <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D64D4D]">{govErr}</div>}

      {/* 5 Executive & Governance KPIs */}
      <section aria-label="Manager Oversight KPIs" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          label="Portfolio Borrowers"
          value={kpis.total_customers.toLocaleString()}
          subtitle={`${kpis.high_risk_customers ?? 0} high-risk accounts flagged`}
          icon={Users}
          accent="navy"
        />
        <MetricCard
          label="Avg. Portfolio Risk"
          value={kpis.average_predicted_risk !== null ? `${kpis.average_predicted_risk}%` : "—"}
          subtitle="Mean estimated delinquency risk"
          icon={Activity}
          accent="warning"
        />
        <MetricCard
          label="Production Sign-Off"
          value={kpis.model_status || "Pending"}
          subtitle={kpis.model_version ? `Active version v${kpis.model_version}` : "No model registered"}
          icon={ShieldCheck}
          accent={kpis.model_status === "Approved" ? "positive" : "blue"}
        />
        <MetricCard
          label="Team Review SLA"
          value={`${completionPct}%`}
          subtitle={`${doneRev} of ${totalRev} team cases completed`}
          icon={ClipboardCheck}
          accent="teal"
        />
        <MetricCard
          label="Age-Band Fairness Gap"
          value={
            fairness_summary?.demographic_parity_difference !== null &&
            fairness_summary?.demographic_parity_difference !== undefined
              ? `${(fairness_summary.demographic_parity_difference * 100).toFixed(1)}%`
              : "—"
          }
          subtitle="Selection-rate disparity across age bands"
          icon={Scale}
          accent="blue"
        />
      </section>

      {/* Model Governance Sign-Off Queue */}
      <section className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5EAF0] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#172538]">Model Sign-Off Queue (Manager Approval Required)</h2>
            <p className="text-xs text-[#68778A]">
              Only Managers can promote Candidate or Validated models to Approved production use.
            </p>
          </div>
          <Link href="/models?tab=versions" className="text-xs font-semibold text-[#3567D4] hover:underline">
            Manage All Versions
          </Link>
        </div>

        {!pending_models || pending_models.length === 0 ? (
          <div className="px-6 py-5 text-xs text-[#68778A] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#198754]" />
            All recent challenger models are already reviewed. Active model v{kpis.model_version || "—"} is in governance compliance.
          </div>
        ) : (
          <div className="divide-y divide-[#E5EAF0]">
            {pending_models.map((m) => (
              <div key={m.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#172538]">{m.name}</span>
                    <span className="font-mono text-[#68778A]">v{m.version}</span>
                    <StatusBadge label={m.status} />
                  </div>
                  <div className="text-[#68778A]">
                    Algorithm: {friendlyModelName(m.algorithm)} • Holdout ROC-AUC:{" "}
                    <strong className="text-[#172538]">{m.roc_auc !== null ? `${(m.roc_auc * 100).toFixed(1)}%` : "—"}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleModelSignOff(m.id, "Approved")}
                    disabled={busyId === m.id}
                    className="px-3 py-1.5 rounded-lg bg-[#198754] text-white font-semibold hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {busyId === m.id ? "Updating..." : "Approve for Branch Use"}
                  </button>
                  {m.status !== "Archived" && (
                    <button
                      onClick={() => handleModelSignOff(m.id, "Archived")}
                      disabled={busyId === m.id}
                      className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-[#68778A] hover:bg-[#F5F7FA]"
                    >
                      Archive
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Customer Review Cases Awaiting Manager Approval */}
      <section className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5EAF0] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#172538]">
              Customer Cases Pending Manager Approval ({pendingCases.length})
            </h2>
            <p className="text-xs text-[#68778A]">
              Cases reviewed by Risk Analysts or waiting in queue — final customer approval rests with Managers (never Data Scientists).
            </p>
          </div>
          <Link href="/interventions" className="text-xs font-semibold text-[#3567D4] hover:underline">
            Open Full Queue
          </Link>
        </div>

        {pendingCases.length === 0 ? (
          <div className="px-6 py-5 text-xs text-[#68778A] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#198754]" />
            All borrower review cases in this workspace are approved or finalized.
          </div>
        ) : (
          <div className="divide-y divide-[#E5EAF0]">
            {pendingCases.map((c) => (
              <div key={c.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/customers/${encodeURIComponent(c.customer_id)}`} className="font-mono font-semibold text-[#3567D4] hover:underline">
                      {c.customer_id}
                    </Link>
                    <span className="font-semibold text-[#172538]">{c.proposed_action}</span>
                    <StatusBadge label={c.review_status} />
                  </div>
                  <div className="text-[#68778A]">
                    Submitted by: <strong className="text-[#172538]">{c.reviewer}</strong> • {c.outcome}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleCaseDecision(c.id, "Approved")}
                    disabled={busyCaseId === c.id}
                    className="px-3 py-1.5 rounded-lg bg-[#198754] text-white font-semibold hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {busyCaseId === c.id ? "Updating..." : "Approve Case"}
                  </button>
                  <button
                    onClick={() => handleCaseDecision(c.id, "Pending Review")}
                    disabled={busyCaseId === c.id}
                    className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-[#68778A] hover:bg-[#F5F7FA]"
                  >
                    Send Back
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Row 2: Analyst Team Workload SLA + Age-Band Fairness Parity Audit */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-[#172538]">Team Review Workload & SLA</h3>
              <p className="text-xs text-[#68778A]">Review completion breakdown per analyst across {totalRev} total cases.</p>
            </div>
            <Link href="/interventions" className="inline-flex items-center gap-1 text-xs font-semibold text-[#3567D4] hover:underline">
              Full Queue <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {!team_review_summary?.by_reviewer || team_review_summary.by_reviewer.length === 0 ? (
            <div className="p-6 text-xs text-[#68778A]">No analyst review activity recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
                  <tr>
                    <th className="px-5 py-3">Reviewer</th>
                    <th className="px-5 py-3 text-right">Assigned</th>
                    <th className="px-5 py-3 text-right">Reviewed</th>
                    <th className="px-5 py-3 text-right">In Progress</th>
                    <th className="px-5 py-3 text-right">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                  {team_review_summary.by_reviewer.map((row) => (
                    <tr key={row.reviewer} className="hover:bg-[#F5F7FA]">
                      <td className="px-5 py-3 font-medium text-[#172538]">{row.reviewer}</td>
                      <td className="px-5 py-3 text-right font-semibold">{row.total}</td>
                      <td className="px-5 py-3 text-right text-[#198754] font-semibold">{row.reviewed}</td>
                      <td className="px-5 py-3 text-right text-[#3567D4]">{row.in_progress}</td>
                      <td className="px-5 py-3 text-right text-[#B57B14]">{row.pending}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-semibold text-[#172538]">Responsible AI Fairness Audit (Age Bands)</h3>
              <p className="text-xs text-[#68778A]">Group recall, precision, and flagging rate comparison for governance sign-off.</p>
            </div>
            <Link href="/segmentation" className="text-xs font-semibold text-[#3567D4] hover:underline">
              Full Report
            </Link>
          </div>
          {!fairness_summary?.groups || fairness_summary.groups.length === 0 ? (
            <div className="p-6 text-xs text-[#68778A]">Train a model to generate fairness metrics.</div>
          ) : (
            <div className="space-y-3 p-5">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
                    <tr>
                      <th className="px-3 py-2">Age Group</th>
                      <th className="px-3 py-2 text-right">Samples</th>
                      <th className="px-3 py-2 text-right">Flag Rate</th>
                      <th className="px-3 py-2 text-right">Precision</th>
                      <th className="px-3 py-2 text-right">Recall</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                    {fairness_summary.groups.map((g) => (
                      <tr key={g.group}>
                        <td className="px-3 py-2 font-medium text-[#172538]">{g.group}</td>
                        <td className="px-3 py-2 text-right">{g.sample_size}</td>
                        <td className="px-3 py-2 text-right">{(g.selection_rate * 100).toFixed(1)}%</td>
                        <td className="px-3 py-2 text-right">{(g.precision * 100).toFixed(1)}%</td>
                        <td className="px-3 py-2 text-right">{(g.recall * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {fairness_summary.limitations && (
                <p className="text-[11px] text-[#68778A] bg-[#F5F7FA] p-2.5 rounded-lg border border-[#E5EAF0]">
                  {fairness_summary.limitations}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Row 3: Portfolio Risk Exposure + Compliance Audit Log Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          className="lg:col-span-6"
          title="Portfolio Risk Exposure"
          description="Borrower concentration across risk probability brackets."
        >
          <RiskBucketBarChart buckets={risk_buckets} />
        </ChartCard>

        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[#172538]">Recent Governance & Activity Audit Trail</h3>
            <Link href="/monitoring" className="text-xs font-semibold text-[#3567D4] hover:underline">
              Full Log
            </Link>
          </div>
          {!audit_preview || audit_preview.length === 0 ? (
            <div className="p-6 text-xs text-[#68778A]">No audit events recorded yet.</div>
          ) : (
            <div className="divide-y divide-[#E5EAF0]">
              {audit_preview.map((a) => (
                <div key={a.id} className="px-6 py-3 text-xs space-y-0.5">
                  <div className="font-semibold text-[#172538]">{a.action}</div>
                  <div className="text-[#68778A]">{a.details}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
