"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";
import { OverviewResponse } from "@/types/api";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { AnalystDashboard } from "@/components/dashboards/AnalystDashboard";
import { DataScientistDashboard } from "@/components/dashboards/DataScientistDashboard";
import { ManagerDashboard } from "@/components/dashboards/ManagerDashboard";

export default function ExecutiveDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [provisioning, setProvisioning] = useState(false);
  const autoTried = useRef(false);

  const { data, isLoading, error, refetch } = useQuery<OverviewResponse>({
    queryKey: ["overview"],
    queryFn: () => apiFetch<OverviewResponse>("/overview"),
  });

  const { data: reviewData } = useQuery<{ items: any[] }>({
    queryKey: ["interventions-preview"],
    queryFn: () => apiFetch<{ items: any[] }>("/interventions"),
  });

  // Auto-provision realistic ML starter portfolio on first login so workspace is immediately usable
  useEffect(() => {
    if (
      data &&
      data.kpis.total_datasets === 0 &&
      !autoTried.current &&
      typeof window !== "undefined" &&
      !sessionStorage.getItem("finsight_user_cleared")
    ) {
      autoTried.current = true;
      setProvisioning(true);
      apiFetch("/workspace/load-starter", { method: "POST" })
        .then(() => {
          queryClient.invalidateQueries();
        })
        .finally(() => setProvisioning(false));
    }
  }, [data, queryClient]);

  const handleExportReport = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finsight_portfolio_summary_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading || provisioning) {
    return (
      <div className="space-y-4">
        {provisioning && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs font-medium text-[#3567D4]">
            Preparing your starter credit portfolio, training ML models, and setting up team review history...
          </div>
        )}
        <LoadingSkeleton />
      </div>
    );
  }
  if (error) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />;
  if (!data) return null;

  const activeRole = user?.role || data.role || "Risk Analyst";

  if (activeRole === "Data Scientist") {
    return <DataScientistDashboard data={data} onExportReport={handleExportReport} />;
  }

  if (activeRole === "Manager") {
    return <ManagerDashboard data={data} onExportReport={handleExportReport} />;
  }

  return (
    <AnalystDashboard
      data={data}
      recentReviews={reviewData?.items || []}
      onExportReport={handleExportReport}
    />
  );
}
