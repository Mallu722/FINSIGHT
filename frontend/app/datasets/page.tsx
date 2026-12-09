"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch, API_BASE, getStoredToken } from "@/lib/api";
import { friendlyFeatureName } from "@/lib/labels";
import { useAuth } from "@/components/AuthProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { ChartCard } from "@/components/ui/ChartCard";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ColumnDef, DataTable } from "@/components/ui/DataTable";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  FileWarning,
  RotateCcw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Tab = "upload" | "quality" | "eda";

interface IssueRow {
  column: string;
  issue_type: string;
  affected_records: number;
  severity: string;
  cleaning_status: string;
}

const ISSUE_COLUMNS: ColumnDef<IssueRow>[] = [
  { key: "col", header: "Field", render: (r) => <span className="text-xs font-medium text-[#172538]">{friendlyFeatureName(r.column)}</span> },
  { key: "type", header: "Check Type", render: (r) => <span className="text-xs">{r.issue_type}</span> },
  { key: "cnt", header: "Rows Affected", align: "right", render: (r) => <span className="text-xs font-semibold">{r.affected_records.toLocaleString()}</span> },
  { key: "sev", header: "Priority", render: (r) => <StatusBadge label={r.severity} variant={r.severity.toLowerCase() as any} /> },
  { key: "st", header: "How Handled", render: (r) => <StatusBadge label={r.cleaning_status} variant="validated" /> },
];

export default function UnifiedDataWorkspacePage() {
  const { user } = useAuth();
  const canManageDatasets = user?.role === "Data Scientist" || user?.role === "Manager";
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("upload");
  const [datasets, setDatasets] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("tab");
      if (t === "quality" || t === "eda" || t === "upload") setTab(t);
    }
    loadDatasets();
  }, []);

  const loadDatasets = async () => {
    try {
      const res = await apiFetch<{ items: any[] }>("/datasets");
      setDatasets(res.items);
      if (res.items.length > 0) {
        selectDataset(res.items[0].id);
      } else {
        setProfile(null);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  const selectDataset = async (id: number) => {
    setSelectedId(id);
    const prof = await apiFetch<any>(`/datasets/${id}/profile`);
    setProfile(prof);
  };

  const handleFile = async (file: File) => {
    setUploading(true);
    setProgress(40);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    try {
      const token = getStoredToken();
      setProgress(75);
      const res = await fetch(`${API_BASE}/datasets/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || "Upload failed");
      setProgress(100);
      queryClient.invalidateQueries();
      await loadDatasets();
      if (json.dataset_id) selectDataset(json.dataset_id);
    } catch (err: any) {
      setError(err.message);
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const clearAllData = async () => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("finsight_user_cleared", "1");
    }
    await apiFetch("/workspace/clear", { method: "DELETE" });
    queryClient.invalidateQueries();
    setDatasets([]);
    setProfile(null);
    setSelectedId(null);
  };

  const reloadStarter = async () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("finsight_user_cleared");
    }
    await apiFetch("/workspace/load-starter", { method: "POST" });
    queryClient.invalidateQueries();
    loadDatasets();
  };

  const prof = profile?.profile;
  const eda = profile?.eda;
  const missingData = prof
    ? Object.entries(prof.missing_counts || {})
        .filter(([, cnt]) => Number(cnt) > 0)
        .map(([col, cnt]) => ({ column: friendlyFeatureName(col), missing: Number(cnt) }))
    : [];
  const totalMissing = missingData.reduce((s, d) => s + d.missing, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Upload & Data Health"
        description="Upload borrower CSV/Excel files, verify data quality, and inspect patterns in one place."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`${API_BASE}/datasets/template`}
              download="finsight_csv_template.csv"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#E5EAF0] text-xs font-semibold text-[#172538] hover:bg-[#F5F7FA]"
            >
              <Download className="h-3.5 w-3.5" /> CSV Template
            </a>
            {datasets.length === 0 && canManageDatasets ? (
              <button
                onClick={reloadStarter}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#168C83] text-white text-xs font-semibold hover:opacity-90"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Load Starter Portfolio
              </button>
            ) : canManageDatasets && datasets.length > 0 ? (
              <button
                onClick={clearAllData}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-red-200 text-xs font-semibold text-[#D64D4D] hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear Data
              </button>
            ) : null}
          </div>
        }
      />

      {/* Clean 3-Tab Switcher replacing 3 separate redundant pages */}
      <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E5EAF0] w-fit shadow-card">
        {[
          { id: "upload", label: "1. Upload & Files" },
          { id: "quality", label: "2. Data Health Check" },
          { id: "eda", label: "3. Visual Insights (EDA)" },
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

      {error && <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D64D4D]">{error}</div>}

      {tab === "upload" && (
        <div className="space-y-6">
          {!canManageDatasets ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-[#B57B14]">
              Viewing datasets in <strong>{user?.role}</strong> read-only mode. Uploading or clearing datasets is restricted to Data Scientists and Managers.
            </div>
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
              }}
              className="lg:col-span-8 bg-white rounded-xl border border-dashed border-slate-300 p-6 flex items-center justify-between gap-4 cursor-pointer hover:border-[#3567D4] shadow-card"
            >
              <div className="flex items-center gap-4">
                <div className="h-11 w-11 rounded-xl bg-[#F5F7FA] border border-[#E5EAF0] flex items-center justify-center text-[#3567D4] shrink-0">
                  <UploadCloud className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#172538]">Drop your CSV or Excel file here</div>
                  <p className="text-xs text-[#68778A] mt-0.5">
                    Checks column format, missing entries, and duplicates automatically (max 50 MB).
                  </p>
                </div>
              </div>
              <span className="px-3.5 py-2 rounded-lg bg-[#3567D4] text-white text-xs font-semibold shrink-0">
                Choose File
              </span>
              <input type="file" accept=".csv,.xlsx" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} className="hidden" />
            </label>

            <div className="lg:col-span-4 bg-white rounded-xl border border-[#E5EAF0] p-5 shadow-card flex flex-col justify-center">
              <div className="flex justify-between text-xs mb-2">
                <span className="font-semibold text-[#172538]">{uploading ? "Validating..." : "Ready for Upload"}</span>
                <span className="font-semibold text-[#3567D4]">{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#F5F7FA] border border-[#E5EAF0] overflow-hidden">
                <div className="h-full bg-[#3567D4] transition-all" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-[11px] text-[#68778A] mt-2">Saved directly to your account database.</p>
            </div>
          </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E5EAF0]">
                <h2 className="text-[15px] font-semibold text-[#172538]">Your Datasets ({datasets.length})</h2>
              </div>
              {datasets.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#68778A]">No files uploaded yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
                      <tr>
                        <th className="px-4 py-3">File</th>
                        <th className="px-4 py-3 text-right">Borrowers</th>
                        <th className="px-4 py-3 text-right">Columns</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5EAF0]">
                      {datasets.map((d) => (
                        <tr
                          key={d.id}
                          onClick={() => selectDataset(d.id)}
                          className={`cursor-pointer ${selectedId === d.id ? "bg-blue-50/70" : "hover:bg-[#F5F7FA]"}`}
                        >
                          <td className="px-4 py-3 font-medium text-[#172538] flex items-center gap-2">
                            <FileSpreadsheet className="h-3.5 w-3.5 text-[#3567D4]" />
                            <span>{d.name}</span>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">{d.row_count.toLocaleString()}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{d.column_count}</td>
                          <td className="px-4 py-3">
                            <StatusBadge label={d.validation_status === "passed" ? "Passed" : "Invalid"} variant={d.validation_status === "passed" ? "passed" : "failed"} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-[#E5EAF0] p-5 shadow-card">
              {!profile ? (
                <div className="py-10 text-center text-xs text-[#68778A]">Select a dataset to view columns.</div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E5EAF0] pb-3">
                    <h3 className="text-sm font-bold text-[#172538]">{profile.name}</h3>
                    <StatusBadge label={profile.validation_status === "passed" ? "Verified" : "Failed"} variant={profile.validation_status === "passed" ? "passed" : "failed"} />
                  </div>
                  <div className="max-h-56 overflow-y-auto border border-[#E5EAF0] rounded-lg divide-y divide-[#E5EAF0]">
                    {(profile.schema_columns || []).map((c: any) => (
                      <div key={c.column} className="px-3 py-2 flex items-center justify-between text-xs">
                        <span className="font-medium text-[#172538]">{friendlyFeatureName(c.column)}</span>
                        <span className="font-mono text-[11px] text-[#68778A]">{c.dtype}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "quality" && prof && (
        <div className="space-y-6">
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard label="Total Rows" value={prof.row_count.toLocaleString()} subtitle={`${prof.column_count} fields inspected`} icon={Database} accent="navy" />
            <MetricCard label="Blank / Missing Cells" value={totalMissing.toLocaleString()} subtitle="Auto-filled safely during training" icon={FileWarning} accent="warning" />
            <MetricCard label="Duplicate Rows" value={prof.duplicate_rows} subtitle="Repeated entries checked" icon={AlertTriangle} accent="blue" />
            <MetricCard label="Health Check" value={prof.passed ? "Passed" : "Needs Fix"} subtitle="Schema & number limits" icon={CheckCircle2} accent={prof.passed ? "positive" : "critical"} />
          </section>

          <div className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5EAF0]">
              <h2 className="text-[15px] font-semibold text-[#172538]">Detected Data Notes ({profile.name})</h2>
            </div>
            <DataTable columns={ISSUE_COLUMNS} rows={profile.issues || []} emptyMessage="All fields passed with zero missingness or outlier warnings." />
          </div>
        </div>
      )}

      {tab === "eda" && eda && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard title="Age Breakdown of Borrowers" description="How many borrowers fall into each age bracket.">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={eda.age_distribution || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                    <XAxis dataKey="band" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3567D4" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard title="Impact of 90+ Day Delays on Default Rate" description="Higher past-due counts correspond to higher observed delinquency rates.">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={eda.late_90_delinquency_rates || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                    <XAxis dataKey="times_90_late" tick={{ fontSize: 11 }} />
                    <YAxis unit="%" tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: number) => [`${v}%`, "Default Rate"]} />
                    <Bar dataKey="delinquency_rate_pct" fill="#D64D4D" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          <ChartCard title="Which Factors Relate Most to Payment Delays?" description="Positive bars mean higher values go together with higher default risk.">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(eda.target_correlations || []).map((c: any) => ({ ...c, label: friendlyFeatureName(c.feature) }))}
                  layout="vertical"
                  margin={{ left: 95 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" horizontal={false} />
                  <XAxis type="number" domain={[-1, 1]} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="label" type="category" width={190} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="correlation" radius={[0, 4, 4, 0]}>
                    {(eda.target_correlations || []).map((item: any, idx: number) => (
                      <Cell key={idx} fill={item.correlation >= 0 ? "#D64D4D" : "#168C83"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      )}
    </div>
  );
}
