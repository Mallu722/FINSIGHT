"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";
import { friendlyFeatureName, riskPlainMeaning } from "@/lib/labels";
import { RiskBadge } from "@/components/RiskBadge";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ArrowLeft } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function CustomerProfileDetailPage() {
  const { user } = useAuth();
  const canSubmitDecision = user?.role === "Risk Analyst" || user?.role === "Manager";
  const isManager = user?.role === "Manager";
  const params = useParams();
  const customerId = decodeURIComponent(String(params?.customerId || ""));
  const [profile, setProfile] = useState<any>(null);
  const [actionChoice, setActionChoice] = useState("Schedule friendly payment reminder call");
  const [notes, setNotes] = useState("");
  const [whatIfUtil, setWhatIfUtil] = useState(0.4);
  const [whatIfResult, setWhatIfResult] = useState<any>(null);
  const [savingReview, setSavingReview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    if (!customerId) return;
    apiFetch<any>(`/customers/${encodeURIComponent(customerId)}`)
      .then((res) => {
        setProfile(res);
        setWhatIfUtil(Number(res.features?.RevolvingUtilizationOfUnsecuredLines ?? 0.4));
      })
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, [customerId]);

  const recordReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingReview(true);
    try {
      await apiFetch("/interventions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_id: customerId, proposed_action: actionChoice, notes }),
      });
      setNotes("");
      load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSavingReview(false);
    }
  };

  const runWhatIf = async () => {
    if (!profile?.features) return;
    const simFeatures = { ...profile.features, RevolvingUtilizationOfUnsecuredLines: whatIfUtil };
    const res = await apiFetch<any>("/what-if", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer_id: customerId, features: simFeatures }),
    });
    setWhatIfResult(res);
  };

  if (error) return <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D64D4D]">{error}</div>;
  if (!profile) return <div className="text-sm text-[#68778A]">Loading customer risk report...</div>;

  const { features, risk, explanation, interventions } = profile;
  const probPct = risk?.probability !== null ? (risk.probability * 100).toFixed(1) : "—";

  const chartData = (explanation?.contributions || []).slice(0, 6).map((c: any) => ({
    label: friendlyFeatureName(c.feature),
    impactPct: Number((c.contribution * 100).toFixed(2)),
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-[#68778A]">
        <Link href="/customers" className="inline-flex items-center gap-1 hover:text-[#172538] font-medium">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Customer List
        </Link>
      </div>

      {/* Top Plain-English Risk Banner */}
      <div className="bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-[#172538]">{customerId}</h1>
            <RiskBadge band={risk.risk_band} />
            {risk.segment_label && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-[#3567D4] border border-blue-200">
                {risk.segment_label}
              </span>
            )}
          </div>
          <p className="text-xs text-[#68778A]">
            Suggested Action: <strong className="text-[#172538]">{riskPlainMeaning(risk.risk_band)}</strong>
          </p>
        </div>

        <div className="text-right">
          <div className="text-[11px] font-semibold uppercase text-[#68778A]">Delay Risk Estimate</div>
          <div className={`text-3xl font-bold tabular-nums ${risk.risk_band === "High" ? "text-[#D64D4D]" : risk.risk_band === "Medium" ? "text-[#D99A28]" : "text-[#198754]"}`}>
            {probPct}%
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns: Key Financial Numbers + Why This Score (Simple English & Waterfall) + What-If */}
        <div className="lg:col-span-8 space-y-6">
          <section className="bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card">
            <h2 className="text-[15px] font-semibold text-[#172538] mb-4">Customer Financial Snapshot</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
                <div className="text-[11px] text-[#68778A]">Credit Card Limit Used</div>
                <div className="text-base font-bold text-[#172538] mt-1">
                  {features.RevolvingUtilizationOfUnsecuredLines !== null ? `${(features.RevolvingUtilizationOfUnsecuredLines * 100).toFixed(1)}%` : "Not reported"}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
                <div className="text-[11px] text-[#68778A]">Monthly Debt vs Income</div>
                <div className="text-base font-bold text-[#172538] mt-1">
                  {features.DebtRatio !== null ? `${(features.DebtRatio * 100).toFixed(0)}%` : "Not reported"}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
                <div className="text-[11px] text-[#68778A]">Monthly Income</div>
                <div className="text-base font-bold text-[#172538] mt-1">
                  {features.MonthlyIncome !== null ? Number(features.MonthlyIncome).toLocaleString() : "Missing (estimated)"}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
                <div className="text-[11px] text-[#68778A]">Late Payments (1–2 Months)</div>
                <div className="text-base font-bold text-[#172538] mt-1">{features["NumberOfTime30-59DaysPastDueNotWorse"] ?? 0} times</div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
                <div className="text-[11px] text-[#68778A]">Serious Delays (3+ Months)</div>
                <div className="text-base font-bold text-[#172538] mt-1">{features.NumberOfTimes90DaysLate ?? 0} times</div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0]">
                <div className="text-[11px] text-[#68778A]">Active Loans & Cards</div>
                <div className="text-base font-bold text-[#172538] mt-1">{features.NumberOfOpenCreditLinesAndLoans ?? 0} accounts</div>
              </div>
            </div>
          </section>

          {explanation && (
            <section className="bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card space-y-5">
              <div>
                <h2 className="text-[15px] font-semibold text-[#172538]">Why Was This Score Given?</h2>
                <p className="text-xs text-[#68778A] mt-0.5">
                  Red bars push the risk score higher; teal bars help pull the risk score down.
                </p>
              </div>

              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ left: 95 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" horizontal={false} />
                    <XAxis type="number" unit="%" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="label" type="category" width={185} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: number) => [`${v > 0 ? "+" : ""}${v}%`, "Score Impact"]} />
                    <Bar dataKey="impactPct" radius={[0, 4, 4, 0]}>
                      {chartData.map((entry: any, idx: number) => (
                        <Cell key={idx} fill={entry.impactPct >= 0 ? "#D64D4D" : "#168C83"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-red-50/70 border border-red-200 space-y-1.5 text-xs">
                  <div className="font-semibold text-[#D64D4D]">Top Reasons Pushing Risk Up</div>
                  {(explanation.top_increasing_factors || []).slice(0, 3).map((f: any) => (
                    <div key={f.feature} className="flex justify-between">
                      <span>{friendlyFeatureName(f.feature)}</span>
                      <strong className="text-[#D64D4D]">+{(f.contribution * 100).toFixed(1)}%</strong>
                    </div>
                  ))}
                </div>
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5 text-xs">
                  <div className="font-semibold text-[#198754]">Top Factors Helping Lower Risk</div>
                  {(explanation.top_decreasing_factors || []).slice(0, 3).map((f: any) => (
                    <div key={f.feature} className="flex justify-between">
                      <span>{friendlyFeatureName(f.feature)}</span>
                      <strong className="text-[#198754]">{(f.contribution * 100).toFixed(1)}%</strong>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {risk.model_version && (
            <section className="bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card">
              <h2 className="text-[15px] font-semibold text-[#172538]">What-If Check (Test Lower Card Usage)</h2>
              <p className="text-xs text-[#68778A] mt-0.5 mb-4">
                Move the slider to see how reducing credit card limit usage changes the estimated risk score.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <input type="range" min="0" max="1.5" step="0.05" value={whatIfUtil} onChange={(e) => setWhatIfUtil(Number(e.target.value))} className="w-56 accent-[#3567D4]" />
                <span className="text-xs font-semibold text-[#172538]">{(whatIfUtil * 100).toFixed(0)}% card usage</span>
                <button onClick={runWhatIf} className="px-4 py-2 rounded-lg bg-[#14243A] text-white text-xs font-semibold hover:bg-[#1C324F]">
                  Test Score
                </button>
              </div>
              {whatIfResult && (
                <div className="mt-4 p-3 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0] flex items-center justify-between text-xs">
                  <span>Simulated Risk Score: <strong>{(whatIfResult.simulated_probability * 100).toFixed(1)}%</strong></span>
                  <RiskBadge band={whatIfResult.simulated_risk_band} />
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right 4 Columns: Record Branch Team Decision */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card space-y-5">
          <div className="flex items-center justify-between border-b border-[#E5EAF0] pb-3">
            <h2 className="text-[15px] font-semibold text-[#172538]">Record Staff Decision</h2>
            <StatusBadge
              label={interventions.length > 0 ? interventions[0].review_status : "Pending Review"}
            />
          </div>

          {!canSubmitDecision ? (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#B57B14]">
              Viewing in <strong>{user?.role}</strong> read-only mode. Borrower case reviews are submitted by Risk Analysts and approved by Managers.
            </div>
          ) : (
          <form onSubmit={recordReview} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1.5">Action to Take</label>
              <select value={actionChoice} onChange={(e) => setActionChoice(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/50 px-3 py-2 text-xs">
                <option value="Schedule friendly payment reminder call">Schedule friendly payment reminder call</option>
                <option value="Offer flexible EMI restructuring review">Offer flexible EMI restructuring review</option>
                <option value="Verify updated monthly income proof">Verify updated monthly income proof</option>
                <option value="Escalate to senior branch manager">Escalate to senior branch manager</option>
                <option value="No action needed — customer healthy">No action needed — customer healthy</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1.5">Staff Notes</label>
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Write brief reason or follow-up note..." className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/50 px-3 py-2 text-xs" />
            </div>
            <button type="submit" disabled={savingReview} className="w-full py-2.5 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-60">
              {savingReview ? "Saving..." : isManager ? "Log Case Decision" : "Queue for Manager Approval"}
            </button>
          </form>
          )}

          <div className="pt-4 border-t border-[#E5EAF0] space-y-2.5">
            <div className="text-xs font-semibold text-[#68778A]">Past Decisions ({interventions.length})</div>
            {interventions.length === 0 ? (
              <p className="text-xs text-[#68778A]">No staff notes recorded for this customer yet.</p>
            ) : (
              interventions.map((inv: any) => (
                <div key={inv.id} className="p-3 rounded-lg bg-[#F5F7FA] border border-[#E5EAF0] text-xs space-y-1">
                  <div className="font-semibold text-[#172538]">{inv.proposed_action}</div>
                  {inv.notes && <p className="text-[#68778A]">{inv.notes}</p>}
                  <div className="text-[11px] text-[#68778A]">{inv.reviewer} • {new Date(inv.created_at).toLocaleDateString()}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
