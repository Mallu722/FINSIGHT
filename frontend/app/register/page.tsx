"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Briefcase,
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

const registerSchema = z
  .object({
    full_name: z.string().min(2, "Please enter your full name"),
    email: z.string().email("Enter a valid work email"),
    organization: z.string().optional(),
    role: z.enum(["Risk Analyst", "Data Scientist", "Manager"]),
    role_passcode: z.string().optional(),
    password: z.string().min(8, "Password must be at least 8 characters"),
  })
  .superRefine((vals, ctx) => {
    if (
      (vals.role === "Manager" || vals.role === "Data Scientist") &&
      (!vals.role_passcode || vals.role_passcode.trim().length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["role_passcode"],
        message: `${vals.role} access requires its separate authorization passcode.`,
      });
    }
  });

type RegisterForm = z.infer<typeof registerSchema>;

const ROLE_OPTIONS: Array<{
  value: "Risk Analyst" | "Data Scientist" | "Manager";
  title: string;
  desc: string;
  restricted: boolean;
  icon: typeof UserCheck;
}> = [
  {
    value: "Risk Analyst",
    title: "Risk Analyst",
    desc: "Screen borrowers, inspect plain-English risk reasons, and record review decisions.",
    restricted: false,
    icon: UserCheck,
  },
  {
    value: "Data Scientist",
    title: "Data Scientist",
    desc: "Upload CSV/Excel data, check quality, train ML models, and monitor data drift.",
    restricted: true,
    icon: FlaskConical,
  },
  {
    value: "Manager",
    title: "Manager",
    desc: "Approve production models, review team workload & SLA, and inspect fairness audits.",
    restricted: true,
    icon: Briefcase,
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPasscode, setShowPasscode] = useState(false);

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: "Risk Analyst", organization: "", role_passcode: "" },
  });

  const selectedRole = watch("role");
  const needsPasscode = selectedRole === "Manager" || selectedRole === "Data Scientist";

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    try {
      const res = await apiFetch<{ access_token: string; user: AuthUser }>("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: values.full_name,
          email: values.email,
          organization: values.organization?.trim() || "Independent",
          role: values.role,
          role_passcode: needsPasscode ? values.role_passcode?.trim() : undefined,
          password: values.password,
        }),
      });
      setSession(res.access_token, res.user);
      router.push("/dashboard");
    } catch (err: any) {
      setServerError(err.message || "Registration failed.");
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E5EAF0] shadow-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5EAF0] pb-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#0F1D30] flex items-center justify-center">
              <ShieldCheck className="h-5 w-5 text-[#168C83]" />
            </div>
            <div>
              <div className="font-display font-bold text-lg text-[#172538]">Create Your FinSight AI Account</div>
              <div className="text-xs text-[#68778A]">Role-based access for analysts, data scientists, and managers</div>
            </div>
          </div>
          <Link href="/login" className="text-xs font-semibold text-[#3567D4] hover:underline">
            Already registered? Sign In
          </Link>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-[#172538] mb-2">
              1. Select Your Access Role
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ROLE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = selectedRole === opt.value;
                return (
                  <button
                    type="button"
                    key={opt.value}
                    onClick={() => {
                      setValue("role", opt.value, { shouldValidate: true });
                      if (!opt.restricted) setValue("role_passcode", "");
                    }}
                    className={`text-left p-3.5 rounded-xl border transition-all ${
                      active
                        ? "border-[#3567D4] bg-blue-50/50 ring-2 ring-[#3567D4]/20"
                        : "border-[#E5EAF0] bg-[#F5F7FA]/40 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172538]">
                        <Icon className={`h-3.5 w-3.5 ${active ? "text-[#3567D4]" : "text-[#68778A]"}`} />
                        {opt.title}
                      </span>
                      {opt.restricted ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-[#B57B14] border border-amber-200">
                          <Lock className="h-2.5 w-2.5" /> Key
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-[#198754] border border-emerald-200">
                          Open
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#68778A] leading-relaxed">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
            <input type="hidden" {...register("role")} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">Full Name</label>
              <input
                {...register("full_name")}
                placeholder="e.g. Priya Sharma"
                className="w-full rounded-lg border border-[#E5EAF0] px-3 py-2 text-xs text-[#172538] focus:outline-none focus:ring-2 focus:ring-[#3567D4]/25"
              />
              {errors.full_name && <p className="text-[11px] text-[#D64D4D] mt-1">{errors.full_name.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">Work Email</label>
              <input
                type="email"
                {...register("email")}
                placeholder="name@institution.com"
                className="w-full rounded-lg border border-[#E5EAF0] px-3 py-2 text-xs text-[#172538] focus:outline-none focus:ring-2 focus:ring-[#3567D4]/25"
              />
              {errors.email && <p className="text-[11px] text-[#D64D4D] mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">
                Organization / Team Name
              </label>
              <input
                {...register("organization")}
                placeholder="e.g. FinSight Credit Team (or leave blank)"
                className="w-full rounded-lg border border-[#E5EAF0] px-3 py-2 text-xs text-[#172538] focus:outline-none focus:ring-2 focus:ring-[#3567D4]/25"
              />
              <p className="text-[11px] text-[#68778A] mt-1">
                Team members using the same organization name collaborate on shared models & reviews.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172538] mb-1">Account Password</label>
              <input
                type="password"
                {...register("password")}
                placeholder="Minimum 8 characters"
                className="w-full rounded-lg border border-[#E5EAF0] px-3 py-2 text-xs text-[#172538] focus:outline-none focus:ring-2 focus:ring-[#3567D4]/25"
              />
              {errors.password && <p className="text-[11px] text-[#D64D4D] mt-1">{errors.password.message}</p>}
            </div>
          </div>

          {needsPasscode && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172538]">
                  <KeyRound className="h-3.5 w-3.5 text-[#B57B14]" />
                  {selectedRole} Authorization Passcode (Required)
                </label>
                <span className="text-[11px] text-[#B57B14] font-medium">Restricted Role Verification</span>
              </div>
              <div className="relative">
                <input
                  type={showPasscode ? "text" : "password"}
                  {...register("role_passcode")}
                  placeholder={`Enter separate ${selectedRole} authorization passcode`}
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
              {errors.role_passcode && (
                <p className="text-[11px] text-[#D64D4D] font-medium">{errors.role_passcode.message}</p>
              )}
              <p className="text-[11px] text-[#68778A]">
                Only authorized {selectedRole === "Manager" ? "branch managers" : "data science engineers"} with the{" "}
                {selectedRole} passcode can hold this role.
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
            {isSubmitting ? "Creating Account..." : `Create ${selectedRole} Account`}
          </button>
        </form>
      </div>
    </div>
  );
}
