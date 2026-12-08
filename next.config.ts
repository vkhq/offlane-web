import type { NextConfig } from "next";
import { DESKTOP_HEADERS, DESKTOP_REDIRECTS, desktopRewrites } from "./app/(desktop)/routing";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The only two paths answered by another server; see app/(desktop)/routing.ts.
  rewrites: async () =>
    desktopRewrites({
      BACKEND_ORIGIN: process.env.BACKEND_ORIGIN,
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    }),
  headers: async () => DESKTOP_HEADERS,
  // The pages' old addresses under /desktop, sent on to their new ones.
  redirects: async () => DESKTOP_REDIRECTS,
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
