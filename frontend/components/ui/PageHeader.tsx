import React from "react";

interface PageHeaderProps {
  title: string;
  description: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
}

export function PageHeader({ title, description, meta, action }: PageHeaderProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-2">
      <div>
        <h1 className="font-display text-[26px] sm:text-[28px] font-semibold tracking-tight text-[#172538]">
          {title}
        </h1>
        <p className="text-sm text-[#68778A] mt-1">{description}</p>
        {meta && <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2.5">{action}</div>}
    </div>
  );
}
