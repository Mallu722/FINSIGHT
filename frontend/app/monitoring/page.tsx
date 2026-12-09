"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { friendlyFeatureName } from "@/lib/labels";
import { useAuth } from "@/components/AuthProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";

type Tab = "drift" | "activity";

export default function UnifiedSystemHealthPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("drift");
  const [datasets, setDatasets] = useState<any[]>([]);
  const [refId, setRefId] = useState<number | "">("");
  const [incId, setIncId] = useState<number | "">("");
  const [drift, setDrift] = useState<any>(null);
  const [audits, setAudits] = useState<any[]>([]);
  const [running, setRunning] = useState(false);
  const [driftError, setDriftError] = useState<string | null>(null);
  const canRunDrift = user?.role === "Data Scientist";

  const load = () => {
    apiFetch<{ items: any[] }>("/datasets").then((r) => {
      setDatasets(r.items);
      if (r.items.length >= 1 && refId === "") {
        setRefId(r.items[0].id);
        setIncId(r.items[r.items.length > 1 ? 1 : 0].id);
      }
    });
    apiFetch("/monitoring/drift").then(setDrift);
    apiFetch<{ items: any[] }>("/audit-logs").then((r) => setAudits(r.items));
  };

  useEffect(() => {
    load();
  }, []);

  const runCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refId || !incId) return;
    setRunning(true);
    setDriftError(null);
    try {
      await apiFetch("/monitoring/drift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference_dataset_id: Number(refId), incoming_dataset_id: Number(incId) }),
      });
      load();
    } catch (err: any) {
      setDriftError(err.message || "Drift check failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Health & Help"
        description="Monitor whether incoming customer data has shifted and view your team's audit log."
      />

      <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E5EAF0] w-fit shadow-card">
        <button onClick={() => setTab("drift")} className={`px-4 py-2 rounded-lg text-xs font-semibold ${tab === "drift" ? "bg-[#14243A] text-white" : "text-[#68778A]"}`}>
          1. Data Drift Check
        </button>
        <button onClick={() => setTab("activity")} className={`px-4 py-2 rounded-lg text-xs font-semibold ${tab === "activity" ? "bg-[#14243A] text-white" : "text-[#68778A]"}`}>
          2. Team Activity & Help
        </button>
      </div>

      {tab === "drift" && (
        <div className="space-y-6">
          {driftError && <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D64D4D]">{driftError}</div>}
          {!canRunDrift ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-[#B57B14]">
              Viewing latest drift metrics in <strong>{user?.role}</strong> read-only mode. Only <strong>Data Scientists</strong> can run new PSI drift checks.
            </div>
          ) : (
            <form onSubmit={runCheck} className="bg-white rounded-xl border border-[#E5EAF0] p-5 shadow-card grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-[#172538] mb-1">Baseline Dataset</label>
                <select value={refId} onChange={(e) => setRefId(Number(e.target.value))} className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/50 px-3 py-2 text-xs">
                  {datasets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172538] mb-1">New Batch to Check</label>
                <select value={incId} onChange={(e) => setIncId(Number(e.target.value))} className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/50 px-3 py-2 text-xs">
                  {datasets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <button type="submit" disabled={running || datasets.length === 0} className="px-4 py-2 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50">
                {running ? "Checking..." : "Check Data Drift"}
              </button>
            </form>
          )}

          {drift?.has_data && (
            <div className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5EAF0]">
                <h2 className="text-[15px] font-semibold text-[#172538]">Field Stability Check (PSI)</h2>
                <p className="text-xs text-[#68778A]">Checks if newer borrowers behave differently from training data.</p>
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
                  <tr>
                    <th className="px-5 py-3">Borrower Field</th>
                    <th className="px-5 py-3 text-right">Drift Score (PSI)</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                  {drift.feature_drifts.map((f: any) => (
                    <tr key={f.feature}>
                      <td className="px-5 py-3 font-medium text-[#172538]">{friendlyFeatureName(f.feature)}</td>
                      <td className="px-5 py-3 text-right font-mono">{f.psi}</td>
                      <td className="px-5 py-3">
                        <StatusBadge label={f.status === "stable" ? "Stable" : f.status === "warning" ? "Slight Shift" : "Alert"} variant={f.status === "stable" ? "low" : f.status === "warning" ? "medium" : "high"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "activity" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5EAF0]">
              <h2 className="text-[15px] font-semibold text-[#172538]">Recent Activity Log</h2>
            </div>
            <div className="divide-y divide-[#E5EAF0] max-h-80 overflow-y-auto">
              {audits.map((a) => (
                <div key={a.id} className="px-6 py-3 text-xs space-y-0.5">
                  <div className="font-semibold text-[#172538]">{a.action}</div>
                  <div className="text-[#68778A]">{a.details}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card space-y-4 text-xs">
            <h2 className="text-[15px] font-semibold text-[#172538]">Account & Simple Guide</h2>
            {user && (
              <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0] space-y-1">
                <div><strong>Signed in:</strong> {user.full_name} ({user.role})</div>
                <div><strong>Email:</strong> {user.email}</div>
                <div><strong>Organization:</strong> {user.organization}</div>
              </div>
            )}
            <div className="space-y-2 text-[#68778A] leading-relaxed">
              <p><strong className="text-[#172538]">How to use FinSight AI in 3 steps:</strong></p>
              <p>1. Go to <strong>Upload & Data Health</strong> to upload your CSV/Excel file.</p>
              <p>2. Go to <strong>Models & Accuracy</strong> to train and pick the best model.</p>
              <p>3. Go to <strong>Check Customer Risk</strong> to inspect any borrower and save branch review decisions.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
