import type { MetadataRoute } from "next";

// The app is deployed under a base path on GitHub Pages, so URLs inside the
// manifest have to carry the same prefix as the rest of the site.
function resolveBasePath(): string {
  const configured = process.env.NEXT_PUBLIC_BASE_PATH;
  if (configured) return configured.replace(/\/+$/, "");
  // next.config.mjs also deploys under /stepfree when GITHUB_PAGES=true, even
  // if NEXT_PUBLIC_BASE_PATH was not exported for the build.
  return process.env.GITHUB_PAGES === "true" ? "/stepfree" : "";
}

const basePath = resolveBasePath();

// Required for the manifest route to be emitted by a static export.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const appScope = `${basePath}/`;

  return {
    id: appScope,
    name: "StepFree",
    short_name: "StepFree",
    description:
      "StepFree maps the step-free routes inside a school: pick a start and a destination and get a route that avoids stairs, with elevator outages taken into account.",
    start_url: appScope,
    scope: appScope,
    display: "standalone",
    background_color: "#F4F6F1",
    theme_color: "#13251E",
    icons: [
      {
        src: `${basePath}/icon.svg`,
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: `${basePath}/icons/icon-192.png`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/icons/icon-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/icons/icon-maskable-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
