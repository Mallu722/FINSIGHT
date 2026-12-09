"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";

const FILTER_TABS = [
  "ALL",
  "Pending Review",
  "In Progress",
  "Awaiting Manager Approval",
  "Reviewed",
  "Approved",
];

export default function TeamReviewQueuePage() {
  const { user } = useAuth();
  const isManager = user?.role === "Manager";
  const isAnalyst = user?.role === "Risk Analyst";
  const canEditReviews = isManager || isAnalyst;

  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [customerId, setCustomerId] = useState("");
  const [action, setAction] = useState("Schedule friendly payment reminder call");
  const [notes, setNotes] = useState("");
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const load = () => {
    apiFetch<{ items: any[] }>("/interventions").then((r) => setItems(r.items));
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setOkMsg(null);
    try {
      await apiFetch("/interventions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_id: customerId, proposed_action: action, notes }),
      });
      setCustomerId("");
      setNotes("");
      setOkMsg("Added case to team review queue.");
      load();
    } catch (err: any) {
      setErrMsg(err.message || "Permission denied.");
    }
  };

  const updateCase = async (id: number, reviewStatus: string, outcome: string) => {
    setErrMsg(null);
    setOkMsg(null);
    try {
      await apiFetch(`/interventions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review_status: reviewStatus, outcome }),
      });
      setOkMsg(`Updated case #${id} -> ${reviewStatus}`);
      load();
    } catch (err: any) {
      setErrMsg(err.message || "Permission denied.");
    }
  };

  const filtered = filter === "ALL" ? items : items.filter((i) => i.review_status === filter);
  const completedCount = items.filter((i) => i.review_status === "Approved" || i.review_status === "Reviewed").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Review Queue"
        description="Two-step human governance: Risk Analysts review flagged borrowers & submit for approval; Managers issue final sign-off."
        meta={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#E5EAF0] text-xs text-[#68778A]">
            Completed / Approved: <strong className="text-[#172538]">{completedCount} of {items.length}</strong> cases
          </span>
        }
      />

      {/* Explicit Governance Clarification Card */}
      <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-xs text-[#172538]">
        <ShieldCheck className="h-4 w-4 text-[#3567D4] shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Who Approves Borrower Cases?</strong>{" "}
          <strong>Risk Analysts</strong> investigate accounts and click <em>Submit for Approval</em>;{" "}
          <strong>Managers</strong> hold exclusive final approval authority (<em>Approve Case</em> / <em>Send Back</em>).{" "}
          <strong>Data Scientists</strong> manage models &amp; drift only and cannot approve customer cases.
        </div>
      </div>

      {okMsg && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#198754] font-medium">{okMsg}</div>}
      {errMsg && <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D64D4D]">{errMsg}</div>}

      {!canEditReviews ? (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-[#B57B14]">
          Viewing branch review queue in <strong>{user?.role}</strong> read-only mode. Creating or approving customer cases is restricted to Risk Analysts and Managers (Data Scientists cannot modify customer decisions).
        </div>
      ) : (
        <form onSubmit={submit} className="bg-white rounded-xl border border-[#E5EAF0] p-5 shadow-card grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#172538] mb-1">Loan / Customer ID</label>
            <input value={customerId} onChange={(e) => setCustomerId(e.target.value)} placeholder="e.g. LN-4812" className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/50 px-3 py-2 text-xs" required />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#172538] mb-1">Action Needed</label>
            <input value={action} onChange={(e) => setAction(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/50 px-3 py-2 text-xs" required />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700">
            Add to Queue
          </button>
          <div className="md:col-span-4">
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional branch notes..." className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/50 px-3 py-2 text-xs" />
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-[#E5EAF0] shadow-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5EAF0] flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[#172538]">Assigned Cases ({filtered.length})</span>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {FILTER_TABS.map((st) => (
              <button
                key={st}
                onClick={() => setFilter(st)}
                className={`px-2.5 py-1 rounded-md font-medium border ${
                  filter === st ? "bg-[#14243A] text-white border-[#14243A]" : "bg-white text-[#68778A] border-[#E5EAF0]"
                }`}
              >
                {st === "ALL" ? "All" : st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F5F7FA] text-[#68778A] uppercase border-b border-[#E5EAF0]">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Staff Member</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Outcome</th>
                <th className="px-5 py-3 text-right">Approval / Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {filtered.map((item) => {
                const isFinalApproved = item.review_status === "Approved";
                const isAwaitingMgr = item.review_status === "Awaiting Manager Approval";
                const isAnalystDone = item.review_status === "Reviewed";

                return (
                  <tr key={item.id} className="hover:bg-[#F5F7FA]">
                    <td className="px-5 py-3 font-mono font-semibold text-[#3567D4]">
                      <Link href={`/customers/${encodeURIComponent(item.customer_id)}`} className="hover:underline">
                        {item.customer_id}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-[#172538] font-medium">{item.proposed_action}</td>
                    <td className="px-5 py-3 text-[#68778A]">{item.reviewer}</td>
                    <td className="px-5 py-3">
                      <StatusBadge label={item.review_status} />
                    </td>
                    <td className="px-5 py-3 text-[#68778A]">{item.outcome}</td>
                    <td className="px-5 py-3 text-right">
                      {!canEditReviews ? (
                        <span className="text-[#68778A]">Read-only</span>
                      ) : isManager ? (
                        isFinalApproved ? (
                          <span className="text-[#198754] font-semibold">Manager Approved</span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => updateCase(item.id, "Approved", `Approved by Manager (${user?.full_name || "Manager"})`)}
                              className="px-2.5 py-1 rounded bg-[#198754] text-white font-semibold hover:bg-emerald-700"
                            >
                              Approve Case
                            </button>
                            <button
                              onClick={() => updateCase(item.id, "Pending Review", `Returned by Manager (${user?.full_name || "Manager"})`)}
                              className="px-2 py-1 rounded border border-[#E5EAF0] text-[#68778A] hover:bg-slate-100"
                            >
                              Send Back
                            </button>
                          </div>
                        )
                      ) : isFinalApproved || isAnalystDone ? (
                        <span className="text-[#198754] font-semibold">Done</span>
                      ) : isAwaitingMgr ? (
                        <span className="text-[#3567D4] font-medium">Awaiting Manager</span>
                      ) : (
                        <button
                          onClick={() => updateCase(item.id, "Awaiting Manager Approval", `Recommended by ${user?.full_name || "Analyst"}`)}
                          className="px-2.5 py-1 rounded bg-[#3567D4] text-white font-semibold hover:bg-blue-700"
                        >
                          Submit for Approval
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
