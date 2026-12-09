"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function RedirectExperiments() {
  const r = useRouter();
  useEffect(() => { r.replace("/models?tab=versions"); }, [r]);
  return null;
}
