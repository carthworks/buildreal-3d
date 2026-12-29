import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self)",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["three"],
  images: {
    unoptimized: true,
  },
  outputFileTracingExcludes: {
    "/api/**": [
      "./.data/**",
      "./.agents/**",
      "./.editor-preview/**",
      "./.tmp-tests/**",
      "./Claude outputs/**",
      "./docs/**",
      "./icoming-plans/**",
      "./outcoimg-plans/**",
      "./public/images/**",
      "./public/models/**",
      "./public/draco/**",
      "./public/sample-plans/**",
      "./sample-plans/**",
      "./tests/**",
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
