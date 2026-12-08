"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function InterventionsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [action, setAction] = useState("Schedule human analyst account review");
  const [notes, setNotes] = useState("");

  const load = () => {
    apiFetch<{ items: any[] }>("/interventions").then((r) => setItems(r.items));
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/interventions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer_id: customerId, proposed_action: action, notes }),
    });
    setCustomerId("");
    setNotes("");
    load();
  };

  const markReviewed = async (id: number) => {
    await apiFetch(`/interventions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ review_status: "Reviewed", outcome: "Analyst Verified" }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Early Intervention Center</h1>
        <p className="text-sm text-slate-600">
          Human-reviewed intervention queue persisted to your database. Records represent analyst actions only.
        </p>
      </div>

      <form onSubmit={submit} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Customer Reference ID</label>
          <input
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            placeholder="e.g. CUST_102"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1">Proposed Analyst Action</label>
          <input
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700">
          Log Review
        </button>
        <div className="md:col-span-4">
          <label className="block text-xs font-medium text-slate-600 mb-1">Analyst Notes</label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Context from risk score, SHAP contributions, or early-warning indicators..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No analyst intervention records logged yet. Use the form above to record a review.
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-6 py-3">Customer</th>
                <th className="px-6 py-3">Proposed Action</th>
                <th className="px-6 py-3">Reviewer</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Outcome</th>
                <th className="px-6 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-3 font-medium text-slate-900">{item.customer_id}</td>
                  <td className="px-6 py-3">{item.proposed_action}</td>
                  <td className="px-6 py-3 text-slate-600 text-xs">{item.reviewer}</td>
                  <td className="px-6 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${item.review_status === "Reviewed" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                      {item.review_status}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-slate-600">{item.outcome}</td>
                  <td className="px-6 py-3">
                    {item.review_status !== "Reviewed" && (
                      <button onClick={() => markReviewed(item.id)} className="text-xs font-semibold text-blue-600 hover:underline">
                        Mark Reviewed
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
