"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function RedirectEda() {
  const r = useRouter();
  useEffect(() => { r.replace("/datasets?tab=eda"); }, [r]);
  return null;
}
