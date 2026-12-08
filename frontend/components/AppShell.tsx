"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Sidebar } from "@/components/Sidebar";

const PUBLIC_ROUTES = new Set(["/login", "/register"]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();
  const isPublic = PUBLIC_ROUTES.has(pathname);

  useEffect(() => {
    if (!loading && !user && !isPublic) {
      router.replace("/login");
    }
    if (!loading && user && isPublic) {
      router.replace("/");
    }
  }, [loading, user, isPublic, router]);

  if (isPublic) {
    return <div className="min-h-screen w-full flex items-center justify-center p-4">{children}</div>;
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center text-sm text-slate-600">
        Verifying authenticated FinSight AI session...
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex">
      <Sidebar />
      <main className="flex-1 min-w-0 p-6 lg:p-8 max-w-7xl mx-auto">{children}</main>
    </div>
  );
}
