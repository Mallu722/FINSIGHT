"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { riskPlainMeaning } from "@/lib/labels";
import { PageHeader } from "@/components/ui/PageHeader";
import { RiskBadge } from "@/components/RiskBadge";
import { ArrowRight, Plus } from "lucide-react";

const DEFAULT_FORM = {
  customer_id: "",
  RevolvingUtilizationOfUnsecuredLines: 0.45,
  age: 35,
  "NumberOfTime30-59DaysPastDueNotWorse": 0,
  DebtRatio: 0.32,
  MonthlyIncome: 50000,
  NumberOfOpenCreditLinesAndLoans: 6,
  NumberOfTimes90DaysLate: 0,
  NumberRealEstateLoansOrLines: 1,
  "NumberOfTime60-89DaysPastDueNotWorse": 0,
  NumberOfDependents: 1,
};

export default function CustomersListPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [hasModel, setHasModel] = useState(false);
  const [search, setSearch] = useState("");
  const [bandFilter, setBandFilter] = useState("ALL");
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState<any>(DEFAULT_FORM);
  const [liveScore, setLiveScore] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("q");
      if (q) setSearch(q);
    }
    apiFetch<{ has_model: boolean; items: any[] }>("/customers?limit=30")
      .then((res) => {
        setCustomers(res.items);
        setHasModel(res.has_model);
      })
      .catch((e) => setError(e.message));
  }, []);

  const submitScore = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { customer_id, ...features } = form;
      const res = await apiFetch<any>("/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_id, features }),
      });
      setLiveScore(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const filtered = customers.filter((c) => {
    const matchText =
      c.customer_id.toLowerCase().includes(search.toLowerCase()) ||
      (c.segment_label || "").toLowerCase().includes(search.toLowerCase());
    const matchBand = bandFilter === "ALL" || c.risk_band === bandFilter;
    return matchText && matchBand;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Check Customer Risk"
        description="Click any customer to see their plain-English risk score, why they were flagged, and record a team decision."
        action={
          <button
            onClick={() => setShowNew((v) => !v)}
            disabled={!hasModel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Check New Applicant
          </button>
        }
      />

      {error && <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D64D4D]">{error}</div>}

      {showNew && (
        <div className="bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card">
          <h2 className="text-[15px] font-semibold text-[#172538] mb-3">Quick Risk Check for a New Applicant</h2>
          <form onSubmit={submitScore} className="grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-[#68778A] mb-1">Applicant ID</label>
              <input value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} placeholder="APP_4021" required className="w-full rounded-lg border border-[#E5EAF0] px-2.5 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#68778A] mb-1">Card Usage (0.0–1.5)</label>
              <input type="number" step="0.01" min="0" value={form.RevolvingUtilizationOfUnsecuredLines} onChange={(e) => setForm({ ...form, RevolvingUtilizationOfUnsecuredLines: Number(e.target.value) })} className="w-full rounded-lg border border-[#E5EAF0] px-2.5 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#68778A] mb-1">Age (Years)</label>
              <input type="number" min="18" max="120" value={form.age} onChange={(e) => setForm({ ...form, age: Number(e.target.value) })} className="w-full rounded-lg border border-[#E5EAF0] px-2.5 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#68778A] mb-1">Debt vs Income Ratio</label>
              <input type="number" step="0.01" min="0" value={form.DebtRatio} onChange={(e) => setForm({ ...form, DebtRatio: Number(e.target.value) })} className="w-full rounded-lg border border-[#E5EAF0] px-2.5 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#68778A] mb-1">Monthly Income</label>
              <input type="number" min="0" value={form.MonthlyIncome} onChange={(e) => setForm({ ...form, MonthlyIncome: Number(e.target.value) })} className="w-full rounded-lg border border-[#E5EAF0] px-2.5 py-2 text-xs" />
            </div>
            <button type="submit" className="py-2 px-4 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700">
              Calculate Risk
            </button>
          </form>
          {liveScore && (
            <div className="mt-4 p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0] flex items-center justify-between text-xs">
              <span>
                Result saved for <strong>{liveScore.customer_id}</strong>: <strong>{(liveScore.default_probability * 100).toFixed(1)}%</strong> ({riskPlainMeaning(liveScore.risk_band)})
              </span>
              <RiskBadge band={liveScore.risk_band} />
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAF0] flex flex-wrap items-center justify-between gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Loan ID (e.g. LN-4812)..."
            className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] text-xs w-64 focus:bg-white focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#68778A] mr-1">Showing {filtered.length} borrowers •</span>
            <span className="text-[#68778A]">Filter:</span>
            {["ALL", "High", "Medium", "Low"].map((b) => (
              <button
                key={b}
                onClick={() => setBandFilter(b)}
                className={`px-2.5 py-1 rounded-md font-medium border ${
                  bandFilter === b ? "bg-[#14243A] text-white border-[#14243A]" : "bg-white text-[#68778A] border-[#E5EAF0]"
                }`}
              >
                {b === "ALL" ? "All Customers" : `${b} Risk`}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
              <tr>
                <th className="px-5 py-3">Customer ID</th>
                <th className="px-5 py-3 text-right">Risk Score</th>
                <th className="px-5 py-3">Risk Level</th>
                <th className="px-5 py-3">Recommended Next Step</th>
                <th className="px-5 py-3">Main Alert</th>
                <th className="px-5 py-3 text-right">Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {filtered.map((c) => (
                <tr key={c.customer_id} className="hover:bg-[#F5F7FA]/70">
                  <td className="px-5 py-3 font-mono font-semibold text-[#172538]">{c.customer_id}</td>
                  <td className="px-5 py-3 text-right tabular-nums font-bold">
                    {c.probability !== null ? `${(c.probability * 100).toFixed(1)}%` : "—"}
                  </td>
                  <td className="px-5 py-3"><RiskBadge band={c.risk_band} /></td>
                  <td className="px-5 py-3 text-[#172538]">{riskPlainMeaning(c.risk_band)}</td>
                  <td className="px-5 py-3 text-[#68778A]">{c.early_warning_indicators?.[0] || "Normal payment profile"}</td>
                  <td className="px-5 py-3 text-right">
                    <Link href={`/customers/${encodeURIComponent(c.customer_id)}`} className="inline-flex items-center gap-1 font-semibold text-[#3567D4] hover:underline">
                      Open Why & Review <ArrowRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
