"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function RedirectFairness() {
  const r = useRouter();
  useEffect(() => { r.replace("/segmentation?tab=fairness"); }, [r]);
  return null;
}
