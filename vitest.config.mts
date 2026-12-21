import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    // Components import "@/lib/..."; mirror the tsconfig path alias.
    alias: { "@": root },
  },
  test: {
    // Library tests stay on node; component tests opt into jsdom with a
    // `// @vitest-environment jsdom` docblock.
    environment: "node",
  },
});
