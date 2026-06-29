import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  allowedDevOrigins: ["*"],
  // Disable Turbopack (use webpack instead) — fixes CSS crash on Windows
  // Turbopack has a bug with PostCSS on Windows causing "connection forcibly closed"
  devIndicators: false,
};

export default nextConfig;
