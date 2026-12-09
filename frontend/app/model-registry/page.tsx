"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function RedirectRegistry() {
  const r = useRouter();
  useEffect(() => { r.replace("/models?tab=versions"); }, [r]);
  return null;
}
