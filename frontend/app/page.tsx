"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function HomeRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dashboard");
  }, [router]);

  return (
    <div className="py-12 text-center text-sm text-[#68778A]">
      Redirecting to Executive Dashboard...
    </div>
  );
}
