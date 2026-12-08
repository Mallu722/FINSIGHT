"use client";

import { useEffect, useState } from "react";
import { apiFetch, API_BASE, getStoredToken } from "@/lib/api";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle, Download, UploadCloud, XCircle } from "lucide-react";

interface DatasetItem {
  id: number;
  name: string;
  source: string;
  filename: string;
  row_count: number;
  column_count: number;
  has_target: boolean;
  fingerprint_sha256: string;
  validation_status: string;
  uploaded_at: string;
}

export default function DatasetsPage() {
  const [datasets, setDatasets] = useState<DatasetItem[]>([]);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [selectedEda, setSelectedEda] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadDatasets = () => {
    apiFetch<{ items: DatasetItem[] }>("/datasets")
      .then((res) => {
        setDatasets(res.items);
        if (res.items.length > 0 && !selectedEda) {
          inspectEda(res.items[0].id);
        }
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    loadDatasets();
  }, []);

  const inspectEda = async (id: number) => {
    try {
      const res = await apiFetch<any>(`/datasets/${id}/eda`);
      setSelectedEda(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setUploadResult(null);

    const form = new FormData();
    form.append("file", file);

    try {
      const token = getStoredToken();
      const res = await fetch(`${API_BASE}/datasets/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || "Upload failed");
      setUploadResult(json.validation);
      setSelectedEda({ dataset_id: json.dataset_id, name: file.name, eda: json.eda, validation: json.validation });
      loadDatasets();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Datasets, Quality & EDA</h1>
          <p className="text-sm text-slate-600">
            Upload your real CSV/Excel dataset to store records in the database, validate quality, and explore statistical EDA.
          </p>
        </div>
        <a
          href={`${API_BASE}/datasets/template`}
          download="finsight_schema_template.csv"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
        >
          <Download className="h-3.5 w-3.5" /> Empty CSV Header Template
        </a>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-8 cursor-pointer hover:border-blue-500 hover:bg-blue-50/30 transition">
          <UploadCloud className="h-8 w-8 text-blue-600 mb-2" />
          <span className="text-sm font-semibold text-slate-800">
            {uploading ? "Validating & storing dataset in database..." : "Click to upload .csv or .xlsx dataset"}
          </span>
          <span className="text-xs text-slate-500 mt-1">
            Supports Kaggle Give Me Some Credit (`cs-training.csv`) or matching custom financial CSVs • Max 50 MB
          </span>
          <input type="file" accept=".csv,.xlsx" onChange={handleUpload} className="hidden" />
        </label>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
        )}

        {uploadResult && (
          <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              {uploadResult.passed ? (
                <CheckCircle className="h-4 w-4 text-emerald-600" />
              ) : (
                <XCircle className="h-4 w-4 text-red-600" />
              )}
              <span>
                Validation {uploadResult.passed ? "Passed" : "Failed"} — {uploadResult.row_count} rows, {uploadResult.column_count} columns
              </span>
            </div>
            {uploadResult.errors?.length > 0 && (
              <ul className="list-disc pl-5 text-red-700 text-xs">
                {uploadResult.errors.map((err: string, i: number) => <li key={i}>{err}</li>)}
              </ul>
            )}
            {uploadResult.warnings?.length > 0 && (
              <ul className="list-disc pl-5 text-amber-700 text-xs">
                {uploadResult.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Your Uploaded Datasets ({datasets.length})</h2>
        </div>
        {datasets.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No datasets uploaded yet. Upload your first CSV or Excel dataset above to begin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Rows</th>
                  <th className="px-6 py-3">Target</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">SHA-256</th>
                  <th className="px-6 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {datasets.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-medium text-slate-900">{d.name}</td>
                    <td className="px-6 py-3">{d.row_count}</td>
                    <td className="px-6 py-3 text-xs">{d.has_target ? "Labelled" : "Unlabelled"}</td>
                    <td className="px-6 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${d.validation_status === "passed" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                        {d.validation_status}
                      </span>
                    </td>
                    <td className="px-6 py-3 font-mono text-xs text-slate-500">{d.fingerprint_sha256.slice(0, 12)}...</td>
                    <td className="px-6 py-3">
                      <button onClick={() => inspectEda(d.id)} className="text-xs font-semibold text-blue-600 hover:underline">
                        View EDA
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedEda?.eda && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              Target Distribution ({selectedEda.name})
            </h3>
            <p className="text-xs text-slate-500 mb-4">Observed delinquency class balance in your uploaded file.</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={selectedEda.eda.target_distribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0D9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-base font-semibold text-slate-900 mb-1">Borrower Age Distribution</h3>
            <p className="text-xs text-slate-500 mb-4">Age band counts across uploaded records.</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={selectedEda.eda.age_distribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="band" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
