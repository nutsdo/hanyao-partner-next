import type { NextConfig } from "next";

// Keep the supplier portal on standard App Router rendering. Next.js 16's
// cacheComponents/partialPrefetching dev validation can lose client reference
// modules after HMR, causing /login to fail its `instant` render check.
const nextConfig: NextConfig = {
  output: "standalone",
  productionBrowserSourceMaps: false,
};

export default nextConfig;
