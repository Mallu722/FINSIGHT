"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function SegmentationFairnessPage() {
  const [seg, setSeg] = useState<any>(null);
  const [fair, setFair] = useState<any>(null);

  useEffect(() => {
    apiFetch("/segments").then(setSeg);
    apiFetch("/fairness/report").then(setFair);
  }, []);

  if (!seg || !fair) return <div className="text-sm text-slate-600">Loading segmentation & fairness reports...</div>;

  if (!seg.has_data || !fair.has_data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Customer Segmentation & Fairness Audit</h1>
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Train a model on your uploaded dataset first to generate K-Means behavioral clusters and group-wise fairness audits.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Customer Segmentation & Fairness Audit</h1>
        <p className="text-sm text-slate-600">
          K-Means behavioral clustering (optimal k={seg.optimal_k}, Silhouette={seg.best_silhouette_score}) and group-wise disparity inspection.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {seg.segments.map((s: any) => (
          <div key={s.segment_id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex justify-between items-start mb-2">
              <h2 className="font-semibold text-slate-900">{s.label}</h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                {s.share_pct}% ({s.customer_count})
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mt-3">
              <div>Avg Utilization: <strong>{s.feature_means.RevolvingUtilizationOfUnsecuredLines}</strong></div>
              <div>Avg DebtRatio: <strong>{s.feature_means.DebtRatio}</strong></div>
              <div>Avg Age: <strong>{s.feature_means.age}</strong></div>
              <div>Avg 90d Late: <strong>{s.feature_means.NumberOfTimes90DaysLate}</strong></div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Group-Wise Fairness Audit (Age Band — Audit Only)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Demographic Parity Difference: <strong>{fair.demographic_parity_difference}</strong> • {fair.limitations}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-6 py-3">Age Band</th>
                <th className="px-6 py-3">Sample Size</th>
                <th className="px-6 py-3">Selection Rate</th>
                <th className="px-6 py-3">Recall</th>
                <th className="px-6 py-3">Precision</th>
                <th className="px-6 py-3">FPR</th>
                <th className="px-6 py-3">FNR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fair.groups.map((g: any) => (
                <tr key={g.group}>
                  <td className="px-6 py-3 font-medium text-slate-900">{g.group}</td>
                  <td className="px-6 py-3">{g.sample_size}</td>
                  <td className="px-6 py-3">{g.selection_rate}</td>
                  <td className="px-6 py-3">{g.recall}</td>
                  <td className="px-6 py-3">{g.precision}</td>
                  <td className="px-6 py-3">{g.false_positive_rate}</td>
                  <td className="px-6 py-3">{g.false_negative_rate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
