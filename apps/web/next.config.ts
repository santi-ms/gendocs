import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@gendocs/core"],
  experimental: {
    typedRoutes: true,
  },
};

export default nextConfig;
