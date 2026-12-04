import type { NextConfig } from "next";

/**
 * The Consultancy Website is static and host-neutral (DEC-390): `next build` writes plain files to out/, which any
 * static host can serve. No server features: no middleware, no API routes, no server actions, no image optimiser.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  // This folder is the whole project, even inside the platform's repository: never the parent folder.
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
};

export default nextConfig;
