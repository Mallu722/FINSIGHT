import React from "react";

interface ChartCardProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function ChartCard({ title, description, action, children, className = "" }: ChartCardProps) {
  return (
    <section className={`bg-white rounded-xl border border-[#E5EAF0] p-6 shadow-card flex flex-col ${className}`}>
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h3 className="text-[15px] font-semibold text-[#172538]">{title}</h3>
          <p className="text-xs text-[#68778A] mt-0.5">{description}</p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="flex-1 min-h-0">{children}</div>
    </section>
  );
}
