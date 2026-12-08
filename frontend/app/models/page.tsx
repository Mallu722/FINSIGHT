"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Play } from "lucide-react";

export default function ModelsPage() {
  const [data, setData] = useState<any>(null);
  const [datasets, setDatasets] = useState<any[]>([]);
  const [selectedDsId, setSelectedDsId] = useState<number | "">("");
  const [modelName, setModelName] = useState("FinSight Risk Model");
  const [costFn, setCostFn] = useState(10);
  const [costFp, setCostFp] = useState(1);
  const [training, setTraining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = () => {
    apiFetch<any>("/models").then(setData).catch((e) => setError(e.message));
    apiFetch<{ items: any[] }>("/datasets").then((res) => {
      const labelled = res.items.filter((d) => d.has_target && d.validation_status === "passed");
      setDatasets(labelled);
      if (labelled.length > 0 && selectedDsId === "") {
        setSelectedDsId(labelled[0].id);
      }
    });
  };

  useEffect(() => {
    loadAll();
  }, []);

  const triggerTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDsId) return;
    setTraining(true);
    setError(null);
    try {
      await apiFetch("/models/train", {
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
      loadAll();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setTraining(false);
    }
  };

  if (!data) return <div className="text-slate-600 text-sm">Loading model registry...</div>;

  const sweep = data.threshold_analysis?.sweep || [];
  const hasBenchmarks = data.benchmark_comparison?.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Model Training, Benchmarking & Calibration</h1>
        <p className="text-sm text-slate-600">
          Train baseline and tree-based models on your uploaded dataset with stratified splits, Isotonic/Platt calibration, and cost-aware threshold tuning.
        </p>
      </div>

      <form onSubmit={triggerTraining} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Training Dataset (Labelled)</label>
          <select
            value={selectedDsId}
            onChange={(e) => setSelectedDsId(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            required
          >
            {datasets.length === 0 && <option value="">No labelled datasets uploaded yet</option>}
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>{d.name} ({d.row_count} rows)</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Model Name</label>
          <input
            value={modelName}
            onChange={(e) => setModelName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">FN Cost</label>
            <input type="number" step="0.5" min="1" value={costFn} onChange={(e) => setCostFn(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">FP Cost</label>
            <input type="number" step="0.5" min="0.5" value={costFp} onChange={(e) => setCostFp(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
          </div>
        </div>
        <button
          type="submit"
          disabled={training || datasets.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          <Play className="h-4 w-4" />
          {training ? "Training..." : "Train Models"}
        </button>
      </form>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

      {!hasBenchmarks ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No models trained yet. Upload a labelled dataset on the Datasets page and click <strong>Train Models</strong> above.
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Validation Benchmark Comparison</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-6 py-3">Model</th>
                    <th className="px-6 py-3">SMOTE</th>
                    <th className="px-6 py-3">ROC-AUC</th>
                    <th className="px-6 py-3">PR-AUC</th>
                    <th className="px-6 py-3">Recall</th>
                    <th className="px-6 py-3">Precision</th>
                    <th className="px-6 py-3">Brier Score</th>
                    <th className="px-6 py-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.benchmark_comparison.map((b: any) => (
                    <tr key={b.model_name} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3 font-medium text-slate-900">{b.model_name}</td>
                      <td className="px-6 py-3 text-slate-600">{b.use_smote ? "Yes" : "No"}</td>
                      <td className="px-6 py-3 font-semibold">{b.validation_metrics.roc_auc}</td>
                      <td className="px-6 py-3 font-semibold text-blue-700">{b.validation_metrics.pr_auc}</td>
                      <td className="px-6 py-3">{b.validation_metrics.recall}</td>
                      <td className="px-6 py-3">{b.validation_metrics.precision}</td>
                      <td className="px-6 py-3">{b.validation_metrics.brier_score}</td>
                      <td className="px-6 py-3 text-slate-500">{b.train_seconds}s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                Business-Cost Threshold Optimization (Illustrative)
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Optimal threshold: <strong>{data.threshold_analysis?.best_threshold}</strong> (Expected cost: {data.threshold_analysis?.best_expected_cost})
              </p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sweep}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="threshold" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="expected_cost" stroke="#2563EB" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 mb-2">
                Engineered Features (7-Point Leakage-Checked Registry)
              </h2>
              <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                {data.feature_registry.map((f: any) => (
                  <div key={f.name} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div className="font-semibold text-slate-900">{f.name}</div>
                    <div className="font-mono text-slate-600 mt-0.5">{f.formula}</div>
                    <div className="text-slate-600 mt-1">{f.business_interpretation}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
