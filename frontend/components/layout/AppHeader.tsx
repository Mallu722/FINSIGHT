"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Database, LogOut, Menu, Search, Shield } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { getRouteMeta } from "@/components/layout/navigation";
import { apiFetch } from "@/lib/api";
import { OverviewResponse } from "@/types/api";

export function AppHeader({ onOpenMobile }: { onOpenMobile: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [searchId, setSearchId] = useState("");
  const meta = getRouteMeta(pathname);

  const { data: overview } = useQuery<OverviewResponse>({
    queryKey: ["overview"],
    queryFn: () => apiFetch<OverviewResponse>("/overview"),
    enabled: !!user,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchId.trim();
    if (!trimmed) return;
    router.push(`/customers?q=${encodeURIComponent(trimmed)}`);
    setSearchId("");
  };

  const kpis = overview?.kpis;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-[#E5EAF0] px-4 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          aria-label="Open menu"
          className="lg:hidden p-2 rounded-lg border border-[#E5EAF0] text-[#172538] hover:bg-[#F5F7FA]"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#68778A] truncate">
          <Link href="/dashboard" className="hover:text-[#172538] font-medium">
            FinSight AI
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <span className="text-[#172538] font-semibold truncate">{meta.label}</span>
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden xl:flex items-center gap-2 text-xs">
          {kpis?.latest_dataset_name && (
            <Link
              href="/datasets"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F5F7FA] border border-[#E5EAF0] text-[#172538] hover:border-slate-300"
            >
              <Database className="h-3.5 w-3.5 text-[#3567D4]" />
              <span className="truncate max-w-[160px]">{kpis.latest_dataset_name}</span>
            </Link>
          )}
          {kpis?.model_version && (
            <Link
              href="/models"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F5F7FA] border border-[#E5EAF0] text-[#172538] hover:border-slate-300"
            >
              <Shield className="h-3.5 w-3.5 text-[#168C83]" />
              <span>Model v{kpis.model_version}</span>
            </Link>
          )}
        </div>

        <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
          <Search className="h-3.5 w-3.5 text-[#68778A] absolute left-2.5" />
          <input
            type="search"
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            placeholder="Find Loan ID (e.g. LN-4812)..."
            aria-label="Find customer by ID"
            className="pl-8 pr-3 py-1.5 w-52 lg:w-60 rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] text-xs text-[#172538] placeholder:text-[#68778A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3567D4]/30"
          />
        </form>

        {user && (
          <div className="flex items-center gap-2.5 pl-2 border-l border-[#E5EAF0]">
            <div className="h-8 w-8 rounded-full bg-[#14243A] text-white text-xs font-semibold flex items-center justify-center">
              {user.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="text-xs font-semibold text-[#172538]">{user.full_name}</div>
              <div className="text-[11px] text-[#68778A]">{user.role}</div>
            </div>
            <button
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg text-[#68778A] hover:text-[#D64D4D] hover:bg-red-50 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
