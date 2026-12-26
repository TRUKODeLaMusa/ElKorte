import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    if (!sbUrl) return [];
    return [
      {
        source: "/api/sb/:path*",
        destination: `${sbUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
