import type { NextConfig } from "next";

import { stagingHeaders } from "./lib/staging-headers";

const nextConfig: NextConfig = {
  images: {
    // Real experience cover images come from itin (guide-uploaded, no
    // fixed set of hosts — could be any CDN/S3/direct URL), so there's no
    // finite allowlist to write here the way there would be for a known
    // set of first-party asset hosts.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  // Staging only: keep it out of search results. No-op in production.
  headers: async () => stagingHeaders(process.env.NEXT_PUBLIC_APP_ENV),
};

export default nextConfig;
