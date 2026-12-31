import type { NextConfig } from "next";

import { stagingHeaders } from "./lib/staging-headers";

// Headers that don't depend on what the page loads, so they can't break a
// script, font or image. A full script/style CSP is a separate piece of work.
const securityHeaders = [
  // Nobody should frame the site (clickjacking on login and checkout).
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Reset and verify links carry a token in the URL: don't pass it on.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // The camera is for scanning guest check-in QR codes; location for nearby search.
  // Payment is left alone: checkout hands off to the provider's own page.
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
];

const nextConfig: NextConfig = {
  // Staging also stays out of search results (no-op in production).
  async headers() {
    return [...stagingHeaders(process.env.NEXT_PUBLIC_APP_ENV), { source: "/:path*", headers: securityHeaders }];
  },
  images: {
    // Only these hosts go through the image optimizer, which fetches the URL
    // from our server. Guide uploads are on Cloudinary; the rest are the
    // seeded listing photos and Google profile pictures. Any other image
    // from the API (e.g. a listing imported from another site) is rendered
    // with `unoptimized`, so it never reaches the optimizer.
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
    dangerouslyAllowSVG: false,
  },
};

export default nextConfig;
