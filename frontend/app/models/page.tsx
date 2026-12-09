"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { friendlyModelName } from "@/lib/labels";
import { useAuth } from "@/components/AuthProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { ChartCard } from "@/components/ui/ChartCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CheckCircle2, PlayCircle } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Tab = "compare" | "train" | "versions";

export default function UnifiedModelsPage() {
  const { user } = useAuth();
  const canTrain = user?.role === "Data Scientist";
  const canApprove = user?.role === "Manager";
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("compare");
  const [data, setData] = useState<any>(null);
  const [datasets, setDatasets] = useState<any[]>([]);
  const [selectedDsId, setSelectedDsId] = useState<number | "">("");
  const [modelName, setModelName] = useState("FinSight Credit Risk Champion");
  const [costFn, setCostFn] = useState(10);
  const [costFp, setCostFp] = useState(1);
  const [training, setTraining] = useState(false);
  const [trainMsg, setTrainMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("tab");
      if (t === "train" || t === "versions" || t === "compare") setTab(t);
    }
    loadAll();
  }, []);

  const loadAll = () => {
    apiFetch("/models").then(setData);
    apiFetch<{ items: any[] }>("/datasets").then((res) => {
      const labelled = res.items.filter((d) => d.has_target && d.validation_status === "passed");
      setDatasets(labelled);
      if (labelled.length > 0 && selectedDsId === "") setSelectedDsId(labelled[0].id);
    });
  };

  const handleTrain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDsId) return;
    setTraining(true);
    setError(null);
    setTrainMsg(null);
    try {
      const res = await apiFetch<any>("/models/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataset_id: Number(selectedDsId),
          model_name: modelName,
          cost_fn: Number(costFn),
          cost_fp: Number(costFp),
          cost_review: 0.5,
        }),
      });
      setTrainMsg(`Trained ${friendlyModelName(res.champion_algorithm)} v${res.version} — Accuracy ${(res.holdout_test_metrics.roc_auc * 100).toFixed(1)}%`);
      queryClient.invalidateQueries();
      loadAll();
      setTab("compare");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setTraining(false);
    }
  };

  const updateStatus = async (id: number, statusValue: string) => {
    setError(null);
    setTrainMsg(null);
    try {
      await apiFetch(`/models/${id}/status?status_value=${statusValue}`, { method: "PATCH" });
      setTrainMsg(`Updated model governance status to ${statusValue}.`);
      queryClient.invalidateQueries();
      loadAll();
    } catch (err: any) {
      setError(err.message || "Permission denied.");
    }
  };

  if (!data) return <div className="text-sm text-[#68778A]">Loading models...</div>;

  const benchmarks = (data.benchmark_comparison || []).filter((b: any) => b.model_name !== "dummy_most_frequent");
  const holdoutCurves = data.holdout_test_metrics?.curves || {};
  const sweep = data.threshold_analysis?.sweep || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Models & Accuracy"
        description="Train multiple algorithms, compare accuracy side-by-side, and manage approved versions."
        action={
          canTrain ? (
            <button
              onClick={() => setTab("train")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700"
            >
              <PlayCircle className="h-3.5 w-3.5" /> Train New Model
            </button>
          ) : (
            <StatusBadge label={`${user?.role || "Read-Only"} View`} variant="neutral" />
          )
        }
      />

      <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E5EAF0] w-fit shadow-card">
        {[
          { id: "compare", label: "1. Compare Models" },
          { id: "train", label: "2. Train Model" },
          { id: "versions", label: "3. Saved Versions" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as Tab)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              tab === t.id ? "bg-[#14243A] text-white" : "text-[#68778A] hover:text-[#172538]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {trainMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#198754] font-medium flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {trainMsg}
        </div>
      )}
      {error && <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D64D4D]">{error}</div>}

      {tab === "compare" && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5EAF0]">
              <h2 className="text-[15px] font-semibold text-[#172538]">Tested Algorithms Comparison</h2>
              <p className="text-xs text-[#68778A]">Higher ROC-AUC and Recall mean better detection of risky borrowers.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
                  <tr>
                    <th className="px-5 py-3">Model</th>
                    <th className="px-5 py-3 text-right">Overall Accuracy (ROC-AUC)</th>
                    <th className="px-5 py-3 text-right">Risk Catch Rate (Recall)</th>
                    <th className="px-5 py-3 text-right">Precision</th>
                    <th className="px-5 py-3 text-right">Calibration Error (Brier)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                  {benchmarks.map((b: any) => (
                    <tr key={b.model_name} className="hover:bg-[#F5F7FA]">
                      <td className="px-5 py-3 font-semibold text-[#172538]">{friendlyModelName(b.model_name)}</td>
                      <td className="px-5 py-3 text-right font-bold text-[#3567D4]">
                        {(b.validation_metrics.roc_auc * 100).toFixed(1)}% ({b.validation_metrics.roc_auc})
                      </td>
                      <td className="px-5 py-3 text-right">{(b.validation_metrics.recall * 100).toFixed(1)}%</td>
                      <td className="px-5 py-3 text-right">{(b.validation_metrics.precision * 100).toFixed(1)}%</td>
                      <td className="px-5 py-3 text-right">{b.validation_metrics.brier_score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard title="Accuracy Curve (ROC)" description="Closer to top-left means stronger risk separation.">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={holdoutCurves.roc || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                    <XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 1]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="tpr" stroke="#3567D4" strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard title="Best Alert Cutoff Finder" description={`Lowest missed-risk cost occurs at cutoff ${((data.threshold_analysis?.best_threshold || 0.2) * 100).toFixed(0)}%.`}>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sweep}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                    <XAxis dataKey="threshold" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="expected_cost" stroke="#168C83" strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>
        </div>
      )}

      {tab === "train" && !canTrain && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-xs text-[#B57B14]">
          Model training is restricted to authorized <strong>Data Scientists</strong>. Signed in as <strong>{user?.role}</strong>. You can review model accuracy and governance versions in tabs 1 and 3.
        </div>
      )}

      {tab === "train" && canTrain && (
        <form onSubmit={handleTrain} className="bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card space-y-5 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">Dataset to Train On</label>
              <select value={selectedDsId} onChange={(e) => setSelectedDsId(Number(e.target.value))} className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/50 px-3 py-2 text-xs" required>
                {datasets.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.row_count} rows)</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">Model Name</label>
              <input value={modelName} onChange={(e) => setModelName(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/50 px-3 py-2 text-xs" required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">Missed Default Weight (FN Cost)</label>
              <input type="number" min="1" step="0.5" value={costFn} onChange={(e) => setCostFn(Number(e.target.value))} className="w-full rounded-lg border border-[#E5EAF0] px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">False Alarm Weight (FP Cost)</label>
              <input type="number" min="0.5" step="0.5" value={costFp} onChange={(e) => setCostFp(Number(e.target.value))} className="w-full rounded-lg border border-[#E5EAF0] px-3 py-2 text-xs" />
            </div>
          </div>
          <button type="submit" disabled={training || datasets.length === 0} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50">
            <PlayCircle className="h-4 w-4" />
            {training ? "Training & Selecting Best Model..." : "Start Training"}
          </button>
        </form>
      )}

      {tab === "versions" && (
        <div className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
              <tr>
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3">Version</th>
                <th className="px-5 py-3 text-right">Accuracy</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {(data.registered_models || []).map((m: any) => (
                <tr key={m.id} className="hover:bg-[#F5F7FA]">
                  <td className="px-5 py-3 font-semibold text-[#172538]">{friendlyModelName(m.algorithm)}</td>
                  <td className="px-5 py-3 font-mono">v{m.version}</td>
                  <td className="px-5 py-3 text-right font-semibold">{m.holdout_metrics?.roc_auc ? `${(m.holdout_metrics.roc_auc * 100).toFixed(1)}%` : "—"}</td>
                  <td className="px-5 py-3"><StatusBadge label={m.status} /></td>
                  <td className="px-5 py-3 flex gap-2">
                    {canApprove ? (
                      <>
                        {m.status !== "Approved" && (
                          <button onClick={() => updateStatus(m.id, "Approved")} className="px-2.5 py-1 rounded bg-[#198754] text-white font-semibold hover:bg-emerald-700">
                            Approve Model
                          </button>
                        )}
                        {m.status !== "Archived" && (
                          <button onClick={() => updateStatus(m.id, "Archived")} className="px-2.5 py-1 rounded border border-[#E5EAF0] text-[#68778A] hover:bg-[#F5F7FA]">
                            Archive
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="text-[11px] text-[#68778A]">
                        {m.status === "Approved" ? "Approved by Manager" : "Manager approval required"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
