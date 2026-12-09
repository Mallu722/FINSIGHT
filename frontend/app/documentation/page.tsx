"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function RedirectDocs() {
  const r = useRouter();
  useEffect(() => { r.replace("/monitoring?tab=activity"); }, [r]);
  return null;
}
