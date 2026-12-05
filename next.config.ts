import type { NextConfig } from "next";

// Sent with every page and API answer. No script CSP: Next.js and CopilotKit use inline scripts.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Cache Components is off: CopilotKit's client components generate ids during
  // render, which Cache Components rejects at prerender. We don't need it.
  // Keep the turbopack block below: it is how Tailwind loads.
  // The customer's chat moved to the Assistant tab.
  async redirects() {
    return [{ source: "/request", destination: "/assistant", permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
