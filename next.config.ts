import type { NextConfig } from "next";
import { createMDX } from "fumadocs-mdx/next";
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
  // The docs' Markdown, search, share pictures and feature links are made
  // from these files as the site is built; should the host ever make one
  // again, the files must be beside it.
  outputFileTracingIncludes: {
    "/docs/**": ["./content/docs/**/*", "./lib/docs/fonts/*", "./app/theme.css"],
    // The home page's share picture is drawn the same way.
    "/og": ["./lib/docs/fonts/*", "./app/theme.css"],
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

// The docs' pages are compiled from content/docs by the collection that
// lib/docs/source.ts defines. The plugin compiles only the modules that
// import its macro, so it needs no list of them.
const withMDX = createMDX();

export default withMDX(nextConfig);
