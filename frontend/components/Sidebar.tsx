"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  ClipboardCheck,
  Database,
  LayoutDashboard,
  Layers,
  LogOut,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const NAV_ITEMS = [
  { href: "/", label: "Executive Overview", icon: LayoutDashboard },
  { href: "/datasets", label: "Datasets & EDA", icon: Database },
  { href: "/models", label: "Models & Training", icon: BarChart3 },
  { href: "/customers", label: "Customer Risk & XAI", icon: Users },
  { href: "/segmentation", label: "Segments & Fairness", icon: Layers },
  { href: "/interventions", label: "Early Interventions", icon: ClipboardCheck },
  { href: "/monitoring", label: "Monitoring & Audit", icon: Activity },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="w-64 shrink-0 bg-[#0F2942] text-slate-100 min-h-screen flex flex-col border-r border-slate-800/80 shadow-lg">
      <div className="px-6 py-5 border-b border-slate-700/60">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] flex items-center justify-center shadow">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">FinSight AI 2.0</h1>
            <p className="text-[11px] text-slate-300">Credit Risk Intelligence</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-[#2563EB] text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 m-3 rounded-xl bg-slate-900/50 border border-slate-700/60 space-y-3">
        {user && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user.full_name}</p>
              <p className="text-[11px] text-teal-300 truncate">{user.role} • {user.organization}</p>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
        <p className="text-[11px] text-slate-400 leading-relaxed border-t border-slate-700/60 pt-2">
          Human-in-the-loop estimates only. All credit actions require human review.
        </p>
      </div>
    </aside>
  );
}
