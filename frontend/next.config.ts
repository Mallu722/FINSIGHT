import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(process.env.NEXT_OUTPUT_STANDALONE === "true" ? { output: "standalone" as const } : {}),
  async rewrites() {
    const raw = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8000").trim().replace(/\/$/, "");
    const backendUrl = raw.startsWith("http://") || raw.startsWith("https://") ? raw : `http://${raw}`;
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
