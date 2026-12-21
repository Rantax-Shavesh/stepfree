import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

// app/manifest.ts only imports MetadataRoute as a type, so vitest can load it
// without the Next.js runtime. The base path is computed at module scope, so
// each case reloads the module with a fresh environment.
const ENV_KEYS = ["GITHUB_PAGES", "NEXT_PUBLIC_BASE_PATH"] as const;
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function loadManifest(env: Partial<Record<(typeof ENV_KEYS)[number], string>> = {}) {
  vi.resetModules();
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, env);

  const { default: manifest } = await import("../app/manifest");
  return manifest();
}

async function loadNextConfig(
  env: Partial<Record<(typeof ENV_KEYS)[number], string>> = {},
): Promise<{
  basePath?: string;
  env?: Record<string, string | undefined>;
  output?: string;
}> {
  vi.resetModules();
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, env);

  const { default: config } = await import("../next.config.mjs");
  return config;
}

afterEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
});

/**
 * Manifest URLs must point at real files. They live in public/, except the
 * metadata icons Next serves from app/ (app/icon.svg becomes /icon.svg).
 */
function expectManifestFile(src: string, basePath: string) {
  expect(src.startsWith(basePath)).toBe(true);
  const relative = src.slice(basePath.length).replace(/^\/+/, "");
  const publicFile = path.join(projectRoot, "public", relative);
  const appMetadataFile = path.join(projectRoot, "app", relative);
  const exists = existsSync(publicFile) || (relative === "icon.svg" && existsSync(appMetadataFile));
  expect(exists, `${src} should resolve to a file`).toBe(true);
}

const ICONS = [
  { file: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: undefined },
  { file: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { file: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  {
    file: "/icons/icon-maskable-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
];

function expectIcons(value: Awaited<ReturnType<typeof loadManifest>>, basePath: string) {
  expect(value.icons).toHaveLength(ICONS.length);
  ICONS.forEach((icon, index) => {
    const entry = value.icons?.[index];
    expect(entry?.src).toBe(`${basePath}${icon.file}`);
    expect(entry?.sizes).toBe(icon.sizes);
    expect(entry?.type).toBe(icon.type);
    expect(entry?.purpose).toBe(icon.purpose);
    expectManifestFile(entry!.src!, basePath);
  });
}

const SCREENSHOTS = [
  { file: "/screenshots/route.png", label: "A step-free route planned from the Science Lab to Room 211" },
  {
    file: "/screenshots/editor.png",
    label: "The school map editor, editing a place and its connections",
  },
];

function expectScreenshots(value: Awaited<ReturnType<typeof loadManifest>>, basePath: string) {
  expect(value.screenshots).toHaveLength(SCREENSHOTS.length);
  SCREENSHOTS.forEach((screenshot, index) => {
    const entry = value.screenshots?.[index];
    expect(entry?.src).toBe(`${basePath}${screenshot.file}`);
    expect(entry?.sizes).toBe("1920x1080");
    expect(entry?.type).toBe("image/png");
    expect(entry?.form_factor).toBe("wide");
    expect(entry?.label).toBe(screenshot.label);
    expectManifestFile(entry!.src!, basePath);
  });
}

function expectShortcuts(value: Awaited<ReturnType<typeof loadManifest>>, basePath: string) {
  const appScope = `${basePath}/`;
  expect(value.shortcuts).toHaveLength(2);

  const [plan, edit] = value.shortcuts ?? [];
  expect(plan?.name).toBe("Plan a route");
  expect(plan?.url).toBe(`${appScope}?from=f1-lab&to=f2-211`);
  expect(plan?.icons?.[0]?.src).toBe(`${basePath}/icons/icon-192.png`);
  expect(edit?.name).toBe("Edit the school map");
  expect(edit?.url).toBe(`${appScope}?edit=1`);
  expect(edit?.icons?.[0]?.src).toBe(`${basePath}/icons/icon-192.png`);

  for (const shortcut of [plan, edit]) {
    expectManifestFile(shortcut!.icons![0]!.src!, basePath);
  }
}

describe("web app manifest", () => {
  it("uses the site root outside GitHub Pages", async () => {
    const value = await loadManifest();

    expect(value.start_url).toBe("/");
    expect(value.scope).toBe("/");
    expect(value.id).toBe("/");
    expectIcons(value, "");
    expectScreenshots(value, "");
    expectShortcuts(value, "");
  });

  it("only reads the base path inlined by next.config", async () => {
    // app/manifest.ts no longer guesses from GITHUB_PAGES; next.config.mjs is
    // the single source of truth and inlines NEXT_PUBLIC_BASE_PATH.
    const value = await loadManifest({ GITHUB_PAGES: "true" });

    expect(value.start_url).toBe("/");
    expect(value.scope).toBe("/");
    expect(value.id).toBe("/");
  });

  it("normalizes a trailing slash from NEXT_PUBLIC_BASE_PATH", async () => {
    const value = await loadManifest({ NEXT_PUBLIC_BASE_PATH: "/custom/" });

    expect(value.start_url).toBe("/custom/");
    expect(value.scope).toBe("/custom/");
    expect(value.id).toBe("/custom/");
    expectIcons(value, "/custom");
    expectScreenshots(value, "/custom");
    expectShortcuts(value, "/custom");
  });

  it("keeps the installability metadata", async () => {
    const value = await loadManifest();

    expect(value.name).toBe("StepFree");
    expect(value.short_name).toBe("StepFree");
    expect(value.display).toBe("standalone");
    expect(value.theme_color).toBe("#13251E");
    expect(value.orientation).toBe("any");
    expect(value.lang).toBe("en");
    expect(value.categories).toEqual(["education", "navigation"]);
  });
});

describe("base path configuration", () => {
  it("defaults to the site root", async () => {
    const config = await loadNextConfig();

    expect(config.basePath).toBe("");
    expect(config.env?.NEXT_PUBLIC_BASE_PATH).toBe("");
    expect(config.output).toBeUndefined();
  });

  it("falls back to /stepfree for GitHub Pages and exposes it to the client", async () => {
    const config = await loadNextConfig({ GITHUB_PAGES: "true" });

    expect(config.basePath).toBe("/stepfree");
    expect(config.env?.NEXT_PUBLIC_BASE_PATH).toBe("/stepfree");
    expect(config.output).toBe("export");
  });

  it("gives an explicit NEXT_PUBLIC_BASE_PATH priority and trims it", async () => {
    const config = await loadNextConfig({
      GITHUB_PAGES: "true",
      NEXT_PUBLIC_BASE_PATH: "/custom/",
    });

    expect(config.basePath).toBe("/custom");
    expect(config.env?.NEXT_PUBLIC_BASE_PATH).toBe("/custom");
  });
});
