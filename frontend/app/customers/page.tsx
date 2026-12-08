"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { RiskBadge } from "@/components/RiskBadge";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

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

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [hasModel, setHasModel] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string>("");
  const [riskDetail, setRiskDetail] = useState<any>(null);
  const [explanation, setExplanation] = useState<any>(null);
  const [whatIfUtil, setWhatIfUtil] = useState<number>(0.35);
  const [whatIfResult, setWhatIfResult] = useState<any>(null);
  const [newForm, setNewForm] = useState<any>(DEFAULT_FORM);
  const [liveScore, setLiveScore] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ has_model: boolean; items: any[] }>("/customers?limit=30")
      .then((res) => {
        setCustomers(res.items);
        setHasModel(res.has_model);
        if (res.items.length > 0 && res.has_model) {
          selectCustomer(res.items[0].customer_id);
        }
      })
      .catch((e) => setError(e.message));
  }, []);

  const selectCustomer = async (cid: string) => {
    setSelectedId(cid);
    setWhatIfResult(null);
    setError(null);
    try {
      const [r, e] = await Promise.all([
        apiFetch<any>(`/customers/${encodeURIComponent(cid)}/risk`),
        apiFetch<any>(`/customers/${encodeURIComponent(cid)}/explanation`),
      ]);
      setRiskDetail(r);
      setExplanation(e);
      setWhatIfUtil(Number(r.features?.RevolvingUtilizationOfUnsecuredLines ?? 0.35));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const runWhatIf = async () => {
    if (!riskDetail) return;
    const simFeatures = { ...riskDetail.features, RevolvingUtilizationOfUnsecuredLines: whatIfUtil };
    const res = await apiFetch<any>("/what-if", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer_id: selectedId, features: simFeatures }),
    });
    setWhatIfResult(res);
  };

  const submitLiveScore = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { customer_id, ...features } = newForm;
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Customer Risk & Explainable AI</h1>
        <p className="text-sm text-slate-600">
          Inspect uploaded borrower records, local feature attributions, What-If simulations, or score a new borrower directly into the database.
        </p>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Score New Borrower (Persisted to Database)</h2>
        <form onSubmit={submitLiveScore} className="grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Customer Ref ID</label>
            <input
              value={newForm.customer_id}
              onChange={(e) => setNewForm({ ...newForm, customer_id: e.target.value })}
              placeholder="APP_1042"
              required
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Utilization (0-1.5)</label>
            <input type="number" step="0.01" min="0" value={newForm.RevolvingUtilizationOfUnsecuredLines} onChange={(e) => setNewForm({ ...newForm, RevolvingUtilizationOfUnsecuredLines: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Age</label>
            <input type="number" min="18" max="120" value={newForm.age} onChange={(e) => setNewForm({ ...newForm, age: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Debt Ratio</label>
            <input type="number" step="0.01" min="0" value={newForm.DebtRatio} onChange={(e) => setNewForm({ ...newForm, DebtRatio: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Monthly Income</label>
            <input type="number" min="0" value={newForm.MonthlyIncome} onChange={(e) => setNewForm({ ...newForm, MonthlyIncome: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
          </div>
          <button type="submit" disabled={!hasModel} className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50">
            Predict & Save
          </button>
        </form>
        {liveScore && (
          <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-sm">
            <span>
              Saved Prediction #{liveScore.prediction_id} for <strong>{liveScore.customer_id}</strong>: <strong>{(liveScore.default_probability * 100).toFixed(1)}%</strong>
            </span>
            <RiskBadge band={liveScore.risk_band} />
          </div>
        )}
      </div>

      {customers.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No customer records in your workspace yet. Upload a dataset first on the Datasets page.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">
              Uploaded Borrowers ({customers.length})
            </div>
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {customers.map((c) => (
                <button
                  key={c.customer_id}
                  onClick={() => hasModel && selectCustomer(c.customer_id)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition ${
                    selectedId === c.customer_id ? "bg-blue-50/70 border-l-4 border-blue-600" : ""
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{c.customer_id}</div>
                    <div className="text-xs text-slate-500">{c.segment_label || "Uploaded record"}</div>
                  </div>
                  <div className="text-right">
                    <RiskBadge band={c.risk_band} />
                    <div className="text-xs text-slate-500 mt-1">
                      {c.probability !== null ? `${(c.probability * 100).toFixed(1)}%` : "Train model"}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            {!hasModel ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                Train a model on the Models page to unlock per-customer probabilities, SHAP attributions, and What-If simulations.
              </div>
            ) : (
              riskDetail && explanation && (
                <>
                  <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-500 uppercase font-semibold">Selected Borrower</div>
                      <h2 className="text-xl font-bold text-slate-900">{selectedId}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Segment: {riskDetail.segment_label || "N/A"} • Model v{riskDetail.model_version}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-bold text-slate-900">
                        {(riskDetail.probability * 100).toFixed(1)}%
                      </div>
                      <div className="mt-1"><RiskBadge band={riskDetail.risk_band} /></div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                    <h3 className="text-base font-semibold text-slate-900 mb-1">
                      Local Feature Contributions ({explanation.method})
                    </h3>
                    <p className="text-xs text-slate-500 mb-4">{explanation.interpretation_note}</p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={explanation.contributions.slice(0, 7)} layout="vertical" margin={{ left: 90 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis type="number" tick={{ fontSize: 11 }} />
                          <YAxis dataKey="feature" type="category" width={160} tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Bar dataKey="contribution">
                            {explanation.contributions.slice(0, 7).map((entry: any, idx: number) => (
                              <Cell key={idx} fill={entry.contribution >= 0 ? "#B91C1C" : "#0D9488"} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                    <h3 className="text-base font-semibold text-slate-900 mb-1">Hypothetical What-If Simulation</h3>
                    <p className="text-xs text-slate-500 mb-4">
                      Adjust Revolving Credit Utilization to observe score sensitivity (simulation only, not a guarantee).
                    </p>
                    <div className="flex flex-wrap items-center gap-4">
                      <input type="range" min="0" max="1.5" step="0.05" value={whatIfUtil} onChange={(e) => setWhatIfUtil(Number(e.target.value))} className="w-56" />
                      <span className="text-sm font-mono font-semibold">{(whatIfUtil * 100).toFixed(0)}%</span>
                      <button onClick={runWhatIf} className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700">
                        Simulate Score
                      </button>
                    </div>
                    {whatIfResult && (
                      <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm flex items-center justify-between">
                        <span>Simulated Probability: <strong>{(whatIfResult.simulated_probability * 100).toFixed(1)}%</strong></span>
                        <RiskBadge band={whatIfResult.simulated_risk_band} />
                      </div>
                    )}
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
