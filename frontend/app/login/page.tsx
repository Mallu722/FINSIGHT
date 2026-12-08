"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { AuthUser, useAuth } from "@/components/AuthProvider";

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ access_token: string; user: AuthUser }>("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      setSession(res.access_token, res.user);
      router.push("/");
    } catch (err: any) {
      setError(err.message || "Sign in failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
      <div className="bg-gradient-to-br from-[#0F2942] via-[#13385B] to-[#0D5C63] text-white p-8 flex flex-col justify-between">
        <div>
          <div className="inline-flex items-center gap-2.5 mb-6">
            <div className="h-10 w-10 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
              <ShieldCheck className="h-6 w-6 text-teal-300" />
            </div>
            <div>
              <h1 className="text-lg font-bold">FinSight AI 2.0</h1>
              <p className="text-xs text-slate-300">Credit Risk Intelligence</p>
            </div>
          </div>
          <h2 className="text-2xl font-bold leading-snug mb-3">
            Explainable Credit Risk & Early Delinquency Analytics
          </h2>
          <p className="text-sm text-slate-200 leading-relaxed">
            Upload your financial datasets, benchmark calibrated ML models, inspect local SHAP explanations, and manage human-reviewed early interventions in your private workspace.
          </p>
        </div>
        <div className="text-xs text-slate-300 border-t border-white/15 pt-4 mt-8">
          Isolated database workspace • Zero pre-seeded dummy data • Full audit trail
        </div>
      </div>

      <div className="p-8">
        <h2 className="text-xl font-bold text-slate-900 mb-1">Sign in to your account</h2>
        <p className="text-sm text-slate-500 mb-6">
          Access your datasets, trained models, and risk review queue.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Work Email</label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                required
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition disabled:opacity-60"
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="text-xs text-slate-600 text-center mt-6">
          New to FinSight AI?{" "}
          <Link href="/register" className="text-[#2563EB] font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
