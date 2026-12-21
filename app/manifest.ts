import type { MetadataRoute } from "next";
import { BASE_PATH } from "../lib/base-path";

// The app is deployed under a base path on GitHub Pages, so URLs inside the
// manifest have to carry the same prefix as the rest of the site.
const basePath = BASE_PATH;

// Required for the manifest route to be emitted by a static export.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const appScope = `${basePath}/`;
  const shortcutIcon = {
    src: `${basePath}/icons/icon-192.png`,
    sizes: "192x192",
    type: "image/png",
  };

  return {
    id: appScope,
    name: "StepFree",
    short_name: "StepFree",
    description:
      "StepFree maps the step-free routes inside a school: pick a start and a destination and get a route that avoids stairs, with elevator outages taken into account.",
    lang: "en",
    start_url: appScope,
    scope: appScope,
    display: "standalone",
    orientation: "any",
    background_color: "#F4F6F1",
    theme_color: "#13251E",
    categories: ["education", "navigation"],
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
    // Only wide captures exist (the docs screenshots are 1920x1080), so there
    // is no "narrow" entry to claim.
    screenshots: [
      {
        src: `${basePath}/screenshots/route.png`,
        sizes: "1920x1080",
        type: "image/png",
        form_factor: "wide",
        label: "A step-free route planned from the Science Lab to Room 211",
      },
      {
        src: `${basePath}/screenshots/editor.png`,
        sizes: "1920x1080",
        type: "image/png",
        form_factor: "wide",
        label: "The school map editor, editing a place and its connections",
      },
    ],
    shortcuts: [
      {
        name: "Plan a route",
        short_name: "Plan route",
        description: "Plan a step-free route from the Science Lab to Room 211",
        url: `${appScope}?from=f1-lab&to=f2-211`,
        icons: [shortcutIcon],
      },
      {
        name: "Edit the school map",
        short_name: "Edit map",
        description: "Open StepFree with the school map editor already open",
        url: `${appScope}?edit=1`,
        icons: [shortcutIcon],
      },
    ],
  };
}
