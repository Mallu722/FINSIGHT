import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Info } from "lucide-react";

type Variant =
  | "low"
  | "medium"
  | "high"
  | "approved"
  | "reviewed"
  | "awaiting manager approval"
  | "pending review"
  | "in progress"
  | "candidate"
  | "validated"
  | "archived"
  | "passed"
  | "failed"
  | "neutral";

const STYLES: Record<Variant, { bg: string; text: string; border: string; icon: React.ComponentType<{ className?: string }> }> = {
  low: { bg: "bg-emerald-50", text: "text-[#198754]", border: "border-emerald-200", icon: CheckCircle2 },
  approved: { bg: "bg-emerald-50", text: "text-[#198754]", border: "border-emerald-200", icon: CheckCircle2 },
  reviewed: { bg: "bg-emerald-50", text: "text-[#198754]", border: "border-emerald-200", icon: CheckCircle2 },
  passed: { bg: "bg-emerald-50", text: "text-[#198754]", border: "border-emerald-200", icon: CheckCircle2 },
  validated: { bg: "bg-teal-50", text: "text-[#168C83]", border: "border-teal-200", icon: CheckCircle2 },
  medium: { bg: "bg-amber-50", text: "text-[#B57B14]", border: "border-amber-200", icon: AlertTriangle },
  "pending review": { bg: "bg-amber-50", text: "text-[#B57B14]", border: "border-amber-200", icon: AlertTriangle },
  "awaiting manager approval": { bg: "bg-blue-50", text: "text-[#3567D4]", border: "border-blue-200", icon: Clock },
  "in progress": { bg: "bg-blue-50", text: "text-[#3567D4]", border: "border-blue-200", icon: Clock },
  candidate: { bg: "bg-blue-50", text: "text-[#3567D4]", border: "border-blue-200", icon: Clock },
  high: { bg: "bg-red-50", text: "text-[#D64D4D]", border: "border-red-200", icon: AlertCircle },
  failed: { bg: "bg-red-50", text: "text-[#D64D4D]", border: "border-red-200", icon: AlertCircle },
  archived: { bg: "bg-slate-100", text: "text-[#68778A]", border: "border-[#E5EAF0]", icon: Info },
  neutral: { bg: "bg-slate-100", text: "text-[#68778A]", border: "border-[#E5EAF0]", icon: Info },
};

export function StatusBadge({ label, variant }: { label: string; variant?: Variant }) {
  const normalized = (variant || label.toLowerCase()) as Variant;
  const cfg = STYLES[normalized] || STYLES.neutral;
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
