import { StatusBadge } from "@/components/ui/StatusBadge";

export function RiskBadge({ band }: { band: string }) {
  const norm = band?.toLowerCase() || "neutral";
  if (norm === "high") return <StatusBadge label="High Risk" variant="high" />;
  if (norm === "medium") return <StatusBadge label="Medium Risk" variant="medium" />;
  if (norm === "low") return <StatusBadge label="Low Risk" variant="low" />;
  return <StatusBadge label={band || "Unknown"} variant="neutral" />;
}
