import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // Current season: scores and moves change a few times a week.
    season: { stale: 300, revalidate: 900, expire: 86400 },
    // Finished seasons never change.
    archive: { stale: 86400, revalidate: 604800, expire: 31536000 },
    // The ~5 MB players file: Sleeper asks for at most one call a day.
    daily: { stale: 3600, revalidate: 86400, expire: 172800 },
  },
  images: { remotePatterns: [{ protocol: "https", hostname: "sleepercdn.com" }] },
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
