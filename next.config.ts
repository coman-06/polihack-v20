import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
