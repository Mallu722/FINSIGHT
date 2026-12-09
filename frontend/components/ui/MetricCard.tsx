import { LucideIcon } from "lucide-react";

interface MetricCardProps {
  label: string;
  value: string | number;
  subtitle: string;
  icon: LucideIcon;
  accent?: "blue" | "teal" | "positive" | "warning" | "critical" | "navy";
}

const ACCENT_MAP = {
  blue: "bg-blue-50 text-[#3567D4] border-blue-100",
  teal: "bg-teal-50 text-[#168C83] border-teal-100",
  positive: "bg-emerald-50 text-[#198754] border-emerald-100",
  warning: "bg-amber-50 text-[#D99A28] border-amber-100",
  critical: "bg-red-50 text-[#D64D4D] border-red-100",
  navy: "bg-slate-100 text-[#14243A] border-slate-200",
};

export function MetricCard({ label, value, subtitle, icon: Icon, accent = "blue" }: MetricCardProps) {
  return (
    <div className="bg-white rounded-xl border border-[#E5EAF0] p-5 shadow-card transition hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-[#68778A]">{label}</span>
        <div className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${ACCENT_MAP[accent]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 text-3xl font-bold tracking-tight text-[#172538] tabular-nums">{value}</div>
      <p className="mt-1.5 text-xs text-[#68778A] leading-relaxed">{subtitle}</p>
    </div>
  );
}
