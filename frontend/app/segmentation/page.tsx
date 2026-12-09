"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { ChartCard } from "@/components/ui/ChartCard";
import { Layers } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Tab = "groups" | "fairness";

export default function UnifiedGroupsAndFairnessPage() {
  const [tab, setTab] = useState<Tab>("groups");
  const [seg, setSeg] = useState<any>(null);
  const [fair, setFair] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("tab");
      if (t === "fairness" || t === "groups") setTab(t);
    }
    apiFetch("/segments").then(setSeg);
    apiFetch("/fairness/report").then(setFair);
  }, []);

  if (!seg || !fair) return <div className="text-sm text-[#68778A]">Loading customer groups...</div>;

  if (!seg.has_data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Customer Groups & Fairness" description="Understand borrower behavior groups and check model fairness across age brackets." />
        <EmptyState
          icon={Layers}
          title="No groups generated yet"
          description="Train a model on your dataset first to discover borrower behavior groups and fairness stats."
          ctaLabel="Open Models"
          ctaHref="/models"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Groups & Fairness"
        description="See how borrowers group together by payment habits and verify fair treatment across age groups."
      />

      <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E5EAF0] w-fit shadow-card">
        <button
          onClick={() => setTab("groups")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${tab === "groups" ? "bg-[#14243A] text-white" : "text-[#68778A]"}`}
        >
          1. Behavior Groups
        </button>
        <button
          onClick={() => setTab("fairness")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${tab === "fairness" ? "bg-[#14243A] text-white" : "text-[#68778A]"}`}
        >
          2. Fairness Check
        </button>
      </div>

      {tab === "groups" && (
        <div className="space-y-6">
          <ChartCard title="Borrowers in Each Behavior Group" description={`Automatic grouping across ${seg.optimal_k} distinct credit profiles.`}>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={seg.segments}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="customer_count" fill="#168C83" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {seg.segments.map((s: any) => (
              <div key={s.segment_id} className="bg-white rounded-xl border border-[#E5EAF0] p-5 shadow-card">
                <div className="flex justify-between items-start mb-3">
                  <h2 className="font-semibold text-sm text-[#172538]">{s.label}</h2>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#3567D4] border border-blue-200">
                    {s.share_pct}% ({s.customer_count})
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs text-[#68778A]">
                  <div>Avg Card Usage: <strong className="text-[#172538]">{(s.feature_means.RevolvingUtilizationOfUnsecuredLines * 100).toFixed(0)}%</strong></div>
                  <div>Avg Debt Ratio: <strong className="text-[#172538]">{(s.feature_means.DebtRatio * 100).toFixed(0)}%</strong></div>
                  <div>Avg Age: <strong className="text-[#172538]">{Math.round(s.feature_means.age)} yrs</strong></div>
                  <div>Avg 90d Late: <strong className="text-[#172538]">{s.feature_means.NumberOfTimes90DaysLate}</strong></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "fairness" && fair.has_data && (
        <div className="space-y-6">
          <ChartCard title="Fairness Check Across Age Groups" description="Checks whether the model treats different age groups consistently without bias.">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fair.groups}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                  <XAxis dataKey="group" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="selection_rate" name="Flagged Rate" fill="#3567D4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="recall" name="Risk Catch Rate" fill="#168C83" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <div className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
                <tr>
                  <th className="px-5 py-3">Age Group</th>
                  <th className="px-5 py-3 text-right">People</th>
                  <th className="px-5 py-3 text-right">Flagged %</th>
                  <th className="px-5 py-3 text-right">Catch Rate</th>
                  <th className="px-5 py-3 text-right">False Alarm %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                {fair.groups.map((g: any) => (
                  <tr key={g.group}>
                    <td className="px-5 py-3 font-semibold text-[#172538]">{g.group}</td>
                    <td className="px-5 py-3 text-right">{g.sample_size}</td>
                    <td className="px-5 py-3 text-right">{(g.selection_rate * 100).toFixed(1)}%</td>
                    <td className="px-5 py-3 text-right">{(g.recall * 100).toFixed(1)}%</td>
                    <td className="px-5 py-3 text-right">{(g.false_positive_rate * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
