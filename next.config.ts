import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/flutter", destination: "/flutter/index.html" }];
  },
};

export default nextConfig;
