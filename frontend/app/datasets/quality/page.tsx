"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function RedirectQuality() {
  const r = useRouter();
  useEffect(() => { r.replace("/datasets?tab=quality"); }, [r]);
  return null;
}
