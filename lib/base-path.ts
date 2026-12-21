/**
 * Deploy prefix for the app (empty at the site root, "/stepfree" on GitHub
 * Pages). next.config.mjs computes it once and inlines it into client code
 * through the NEXT_PUBLIC_BASE_PATH env key, so this is the only place the
 * value is read.
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
