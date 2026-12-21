import { afterEach, describe, expect, it, vi } from "vitest";

// app/manifest.ts only imports MetadataRoute as a type, so vitest can load it
// without the Next.js runtime. The base path is computed at module scope, so
// each case reloads the module with a fresh environment.
const ENV_KEYS = ["GITHUB_PAGES", "NEXT_PUBLIC_BASE_PATH"] as const;

async function loadManifest(env: Partial<Record<(typeof ENV_KEYS)[number], string>> = {}) {
  vi.resetModules();
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, env);

  const { default: manifest } = await import("../app/manifest");
  return manifest();
}

afterEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
});

describe("web app manifest", () => {
  it("uses the site root outside GitHub Pages", async () => {
    const value = await loadManifest();

    expect(value.start_url).toBe("/");
    expect(value.scope).toBe("/");
    expect(value.id).toBe("/");
    expect(value.icons?.[0]?.src).toBe("/icon.svg");
  });

  it("falls back to /stepfree on GitHub Pages without NEXT_PUBLIC_BASE_PATH", async () => {
    const value = await loadManifest({ GITHUB_PAGES: "true" });

    expect(value.start_url).toBe("/stepfree/");
    expect(value.scope).toBe("/stepfree/");
    expect(value.id).toBe("/stepfree/");
    expect(value.icons?.[0]?.src).toBe("/stepfree/icon.svg");
  });

  it("prefers NEXT_PUBLIC_BASE_PATH and normalizes a trailing slash", async () => {
    const value = await loadManifest({ NEXT_PUBLIC_BASE_PATH: "/custom/" });

    expect(value.start_url).toBe("/custom/");
    expect(value.scope).toBe("/custom/");
    expect(value.id).toBe("/custom/");
    expect(value.icons?.[0]?.src).toBe("/custom/icon.svg");
  });

  it("keeps the installability metadata", async () => {
    const value = await loadManifest();

    expect(value.name).toBe("StepFree");
    expect(value.short_name).toBe("StepFree");
    expect(value.display).toBe("standalone");
    expect(value.theme_color).toBe("#13251E");
  });
});
