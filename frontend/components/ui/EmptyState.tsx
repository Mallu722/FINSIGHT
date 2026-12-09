import Link from "next/link";
import { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export function EmptyState({ icon: Icon, title, description, ctaLabel, ctaHref }: EmptyStateProps) {
  return (
    <div className="bg-white rounded-xl border border-[#E5EAF0] p-8 text-center shadow-card">
      <div className="mx-auto h-11 w-11 rounded-xl bg-[#F5F7FA] border border-[#E5EAF0] flex items-center justify-center text-[#3567D4] mb-3">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-[#172538]">{title}</h3>
      <p className="text-xs text-[#68778A] max-w-md mx-auto mt-1 leading-relaxed">{description}</p>
      {ctaLabel && ctaHref && (
        <Link
          href={ctaHref}
          className="inline-flex items-center justify-center mt-4 px-4 py-2 rounded-lg bg-[#3567D4] text-white text-xs font-semibold hover:bg-blue-700 transition"
        >
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}
