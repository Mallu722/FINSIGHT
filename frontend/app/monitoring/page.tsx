"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function MonitoringPage() {
  const [datasets, setDatasets] = useState<any[]>([]);
  const [refId, setRefId] = useState<number | "">("");
  const [incId, setIncId] = useState<number | "">("");
  const [drift, setDrift] = useState<any>(null);
  const [audits, setAudits] = useState<any[]>([]);
  const [running, setRunning] = useState(false);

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
    try {
      await apiFetch("/monitoring/drift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference_dataset_id: Number(refId), incoming_dataset_id: Number(incId) }),
      });
      load();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Data Drift Monitoring & Audit Trail</h1>
        <p className="text-sm text-slate-600">
          Compare a reference training dataset against incoming batches using PSI and Kolmogorov-Smirnov tests.
        </p>
      </div>

      <form onSubmit={runCheck} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Reference Dataset</label>
          <select value={refId} onChange={(e) => setRefId(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
            {datasets.length === 0 && <option value="">Upload datasets first</option>}
            {datasets.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.row_count} rows)</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Incoming Dataset</label>
          <select value={incId} onChange={(e) => setIncId(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
            {datasets.length === 0 && <option value="">Upload datasets first</option>}
            {datasets.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.row_count} rows)</option>)}
          </select>
        </div>
        <button type="submit" disabled={running || datasets.length === 0} className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50">
          {running ? "Computing PSI & KS..." : "Run Drift Check"}
        </button>
      </form>

      {drift?.has_data ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Latest Drift Report</h2>
            <p className="text-xs text-slate-500">Reference: {drift.reference_rows} rows • Incoming: {drift.incoming_rows} rows • {drift.note}</p>
          </div>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-6 py-3">Feature</th>
                <th className="px-6 py-3">PSI</th>
                <th className="px-6 py-3">KS Statistic</th>
                <th className="px-6 py-3">KS p-value</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {drift.feature_drifts.map((f: any) => (
                <tr key={f.feature}>
                  <td className="px-6 py-3 font-medium text-slate-900">{f.feature}</td>
                  <td className="px-6 py-3 font-mono">{f.psi}</td>
                  <td className="px-6 py-3 font-mono">{f.ks_statistic}</td>
                  <td className="px-6 py-3 font-mono">{f.ks_p_value}</td>
                  <td className="px-6 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      f.status === "stable" ? "bg-emerald-50 text-emerald-700" : f.status === "warning" ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700"
                    }`}>
                      {f.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
          No drift checks run yet. Select two datasets above and click Run Drift Check.
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Account Audit Trail</h2>
        </div>
        <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
          {audits.map((a) => (
            <div key={a.id} className="px-6 py-3 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-900">{a.action}</span>
                <span className="text-slate-600 ml-2">{a.details}</span>
              </div>
              <span className="text-slate-400 font-mono">{new Date(a.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
