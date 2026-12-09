"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function RedirectTrain() {
  const r = useRouter();
  useEffect(() => { r.replace("/models?tab=train"); }, [r]);
  return null;
}
