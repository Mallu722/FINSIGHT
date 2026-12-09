"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function RedirectExplainability() {
  const r = useRouter();
  useEffect(() => { r.replace("/customers"); }, [r]);
  return null;
}
