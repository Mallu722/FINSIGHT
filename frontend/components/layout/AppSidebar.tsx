"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { getNavGroupsForRole } from "@/components/layout/navigation";
import { useAuth } from "@/components/AuthProvider";

interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function FinSightLogo({ collapsed }: { collapsed: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
      <div className="h-9 w-9 rounded-lg bg-[#3567D4] flex items-center justify-center shrink-0 border border-blue-400/30">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M4 18V12M10 18V6M16 18v-8M20 18v-4" strokeLinecap="round" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="font-display text-sm font-bold tracking-wider text-white whitespace-nowrap">
            FIN SIGHT AI
          </div>
          <div className="text-[11px] text-slate-400 truncate">Simple Risk Intelligence</div>
        </div>
      )}
    </Link>
  );
}

export function AppSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const navGroups = getNavGroupsForRole(user?.role);

  const navContent = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-[#0F1D30] text-slate-200 border-r border-[#1E314A]">
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#1E314A] shrink-0">
          <FinSightLogo collapsed={isCollapsed} />
          {isMobile ? (
            <button
              onClick={onCloseMobile}
              aria-label="Close menu"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#14243A]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={onToggleCollapse}
              aria-label={isCollapsed ? "Expand menu" : "Collapse menu"}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#14243A] transition"
            >
              {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
        </div>

        <nav aria-label="Main Navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {navGroups.map((group) => (
            <div key={group.title}>
              {!isCollapsed && (
                <div className="px-3 mb-2 text-[10px] font-semibold tracking-widest uppercase text-slate-400">
                  {group.title}
                </div>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={isMobile ? onCloseMobile : undefined}
                        title={isCollapsed ? item.label : undefined}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                          active
                            ? "bg-[#14243A] text-white border-l-2 border-[#168C83]"
                            : "text-slate-300 hover:bg-[#14243A]/70 hover:text-white"
                        } ${isCollapsed ? "justify-center px-2" : ""}`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#168C83]" : "text-slate-400"}`} />
                        {!isCollapsed && (
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium truncate">{item.label}</div>
                            <div className="text-[11px] text-slate-400 truncate">{item.helper}</div>
                          </div>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {!isCollapsed && (
          <div className="p-3.5 m-3 rounded-lg bg-[#14243A] border border-[#223652] text-[11px] text-slate-300 leading-relaxed space-y-1.5">
            {user && (
              <div className="inline-flex items-center px-2 py-0.5 rounded bg-[#3567D4]/20 border border-blue-400/30 text-[10px] font-semibold text-blue-200">
                {user.role} Mode
              </div>
            )}
            <span className="font-semibold text-white block">Human Review First</span>
            Scores assist branch staff — final loan decisions always stay with people.
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 ${collapsed ? "w-[72px]" : "w-[252px]"}`}>
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0F1D30]/50" onClick={onCloseMobile} />
          <div className="relative w-[264px] max-w-[85vw] h-full z-10">{navContent(true)}</div>
        </div>
      )}
    </>
  );
}
