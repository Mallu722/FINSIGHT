"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth, AuthUser } from "@/components/AuthProvider";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  role_passcode: z.string().optional(),
});

type LoginForm = z.infer<typeof loginSchema>;
type RolePortal = "Risk Analyst" | "Data Scientist" | "Manager";

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [portal, setPortal] = useState<RolePortal>("Risk Analyst");
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPasscode, setShowPasscode] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const needsPasscode = portal === "Data Scientist" || portal === "Manager";

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    if (needsPasscode && !values.role_passcode?.trim()) {
      setServerError(`${portal} portal requires the separate ${portal} authorization passcode.`);
      return;
    }

    try {
      const res = await apiFetch<{ access_token: string; user: AuthUser }>("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: values.email,
          password: values.password,
          role_passcode: values.role_passcode?.trim() || undefined,
        }),
      });
      setSession(res.access_token, res.user);
      router.push("/dashboard");
    } catch (err: any) {
      const msg = err.message || "Sign in failed.";
      if (msg.includes("Manager authorization passcode")) setPortal("Manager");
      else if (msg.includes("Data Scientist authorization passcode")) setPortal("Data Scientist");
      setServerError(msg);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] grid lg:grid-cols-12">
      <div className="hidden lg:flex lg:col-span-5 bg-[#0F1D30] text-white p-10 flex-col justify-between border-r border-[#1E314A]">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#3567D4] flex items-center justify-center">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="font-display font-bold tracking-wider text-base">FIN SIGHT AI</div>
              <div className="text-xs text-slate-400">Explainable Credit Risk Intelligence</div>
            </div>
          </div>

          <div className="pt-8 space-y-3">
            <h1 className="font-display text-3xl font-bold leading-tight">
              Role-tailored risk clarity for every lending team member.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Every user logs into a workspace built for their responsibility — protected by separate authorization passcodes for Data Scientists and Managers.
            </p>
          </div>

          <div className="space-y-3 pt-4 text-xs text-slate-300">
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#14243A] border border-[#223652]">
              <UserCheck className="h-4 w-4 text-[#168C83] shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block">Risk Analyst Workspace</strong>
                High-risk borrower priority queue, plain-English SHAP reasons, and branch review decisions.
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#14243A] border border-[#223652]">
              <FlaskConical className="h-4 w-4 text-[#3567D4] shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block">Data Scientist Lab (Passcode Protected)</strong>
                Dataset validation, model benchmarking, calibration checks, SHAP drivers, and PSI drift monitoring.
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#14243A] border border-[#223652]">
              <Briefcase className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-white block">Manager Governance (Passcode Protected)</strong>
                Model sign-off approval, analyst workload & SLA tracking, fairness audit, and compliance logs.
              </div>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-slate-400 flex items-center gap-2">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#168C83]" />
          PostgreSQL / SQLite persistence • Scoped JWT + Role Passcodes
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#E5EAF0] shadow-card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#172538]">Sign In</h2>
            <p className="text-xs text-[#68778A] mt-1">Select your role portal to continue</p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 bg-[#F5F7FA] p-1 rounded-xl border border-[#E5EAF0]">
            {(["Risk Analyst", "Data Scientist", "Manager"] as RolePortal[]).map((r) => {
              const active = portal === r;
              const restricted = r !== "Risk Analyst";
              return (
                <button
                  type="button"
                  key={r}
                  onClick={() => {
                    setPortal(r);
                    setServerError(null);
                    if (!restricted) setValue("role_passcode", "");
                  }}
                  className={`px-2 py-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition ${
                    active ? "bg-[#0F1D30] text-white shadow-sm" : "text-[#68778A] hover:text-[#172538]"
                  }`}
                >
                  {restricted && <Lock className="h-3 w-3 shrink-0" />}
                  <span className="truncate">{r}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">Work Email</label>
              <input
                type="email"
                {...register("email")}
                placeholder="you@institution.com"
                className="w-full rounded-lg border border-[#E5EAF0] px-3 py-2 text-xs text-[#172538] focus:outline-none focus:ring-2 focus:ring-[#3567D4]/25"
              />
              {errors.email && <p className="text-[11px] text-[#D64D4D] mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">Account Password</label>
              <input
                type="password"
                {...register("password")}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-[#E5EAF0] px-3 py-2 text-xs text-[#172538] focus:outline-none focus:ring-2 focus:ring-[#3567D4]/25"
              />
              {errors.password && <p className="text-[11px] text-[#D64D4D] mt-1">{errors.password.message}</p>}
            </div>

            {needsPasscode && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-1.5">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172538]">
                  <KeyRound className="h-3.5 w-3.5 text-[#B57B14]" />
                  {portal} Authorization Passcode
                </label>
                <div className="relative">
                  <input
                    type={showPasscode ? "text" : "password"}
                    {...register("role_passcode")}
                    placeholder={`Enter separate ${portal} passcode`}
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 pr-9 text-xs text-[#172538] focus:outline-none focus:ring-2 focus:ring-amber-400/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                    className="absolute right-2.5 top-2 text-[#68778A] hover:text-[#172538]"
                  >
                    {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-[#68778A]">
                  Separate verification required for {portal} privileges.
                </p>
              </div>
            )}

            {serverError && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#D64D4D]">
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {isSubmitting ? "Signing In..." : `Sign In as ${portal}`}
            </button>
          </form>

          <div className="text-center text-xs text-[#68778A] pt-2 border-t border-[#E5EAF0]">
            Need a new workspace account?{" "}
            <Link href="/register" className="font-semibold text-[#3567D4] hover:underline">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
