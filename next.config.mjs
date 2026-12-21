const isPages = process.env.GITHUB_PAGES === "true";

// Single source of truth for the deploy prefix: an explicit override wins,
// and GitHub Pages otherwise serves the app from /stepfree. The `env` key
// inlines the same value into client code (SchoolMap, the manifest, the
// service worker registration), so no other file has to guess it.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || (isPages ? "/stepfree" : "")).replace(
  /\/+$/,
  "",
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  ...(isPages ? { output: "export" } : {}),
};

export default nextConfig;
