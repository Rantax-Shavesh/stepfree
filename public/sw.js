/* StepFree service worker: app-shell precache, offline navigation fallback. */

const CACHE_PREFIX = "stepfree-";
const CACHE_VERSION = "v3";
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const NETWORK_TIMEOUT_MS = 3000;

// Absolute URL of the app shell. Everything below is derived from the
// worker's scope, so the same file works at / and under /stepfree/.
const SHELL_URL = new URL("./", self.registration.scope).href;
const SCOPE_PATH = new URL(self.registration.scope).pathname;
const BASE_PATH = SCOPE_PATH.endsWith("/") ? SCOPE_PATH.slice(0, -1) : SCOPE_PATH;

// Assets that matter offline but are not referenced from the shell HTML:
// the floor plans are loaded as <image href> by the map, and the manifest
// icons are only named in the manifest. Resolved against the shell, so the
// list is base-path aware and the same at / and under /stepfree/.
const EXTRA_PRECACHE = [
  "floors/floor-1.svg",
  "floors/floor-2.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  // Precache the shell, the assets it references, and EXTRA_PRECACHE. A
  // failure to fetch the shell rejects install on purpose: the previous
  // worker (and its cache) keeps serving until a later install succeeds.
  event.waitUntil(precacheShell());
});

self.addEventListener("message", (event) => {
  // skipWaiting is opt-in: the page asks for it and reloads once the new
  // worker takes control, so an old page never runs against a new worker.
  if (event.data === "SKIP_WAITING") {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            // Only touch this app's caches; other apps on the origin keep theirs.
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  if (url.pathname.includes("/_next/static/") || url.pathname.includes("/floors/")) {
    event.respondWith(cacheFirst(request));
  }
});

/**
 * Fetch the shell HTML, cache it, then cache every same-origin asset it
 * references plus the explicit EXTRA_PRECACHE list. Each asset is
 * independent: one 404 or network error never aborts the install.
 */
async function precacheShell() {
  const cache = await caches.open(CACHE_NAME);

  const response = await fetch(SHELL_URL, { cache: "reload" });
  if (!response.ok) {
    throw new Error(`App shell request failed with ${response.status}`);
  }

  // Read the body after storing a copy; a clone must be created first.
  await cache.put(SHELL_URL, response.clone());
  const html = await response.text();

  const assetUrls = extractAssetUrls(html).filter((url) => url !== SHELL_URL);

  await Promise.all([
    ...assetUrls.map((url) => precacheUrl(cache, url)),
    ...EXTRA_PRECACHE.map((path) => precacheUrl(cache, new URL(path, SHELL_URL).href)),
  ]);
}

/** Fetch and cache one URL. Failures are swallowed on purpose. */
async function precacheUrl(cache, url) {
  try {
    const response = await fetch(url, { cache: "reload" });
    if (response.ok) await cache.put(url, response);
  } catch {
    // Best effort: a missing asset must not abort the install.
  }
}

/** Pull src/href URLs out of the shell HTML. */
function extractAssetUrls(html) {
  const urls = new Set();
  const attribute = /(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  let match;

  while ((match = attribute.exec(html)) !== null) {
    const url = toAppUrl(match[1]);
    if (url) urls.add(url);
  }

  return [...urls];
}

/**
 * Resolve a raw URL against the shell and keep it only when it is
 * same-origin and inside this deployment's base path.
 */
function toAppUrl(raw) {
  const value = raw.trim().replace(/&amp;/g, "&");
  if (!value || /^(data:|blob:|mailto:|tel:|javascript:|#)/i.test(value)) return null;

  let url;
  try {
    url = new URL(value, SHELL_URL);
  } catch {
    return null;
  }

  if (url.origin !== self.location.origin) return null;

  const insideScope =
    BASE_PATH === "" || url.pathname === BASE_PATH || url.pathname.startsWith(`${BASE_PATH}/`);
  if (!insideScope) return null;

  url.search = "";
  url.hash = "";
  return url.href;
}

/** Network first, with a hard timeout and cache fallback. */
async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cacheKey = stripQuery(request.url);

  try {
    const response = await withTimeout(fetch(request), NETWORK_TIMEOUT_MS);

    if (response.ok) {
      try {
        await cache.put(cacheKey, response.clone());
      } catch {
        // A cache write failure (quota, opaque response) must not break the page.
      }
      return response;
    }

    // Non-OK response: prefer a previously cached copy.
    const cached = await cache.match(cacheKey, { ignoreVary: true });
    return cached || response;
  } catch {
    const cached = await cache.match(cacheKey, { ignoreVary: true });
    if (cached) return cached;

    // Any other navigation while offline gets the precached app shell.
    const shell = await cache.match(SHELL_URL, { ignoreVary: true });
    if (shell) return shell;

    return new Response("Offline", {
      status: 503,
      headers: { "Content-Type": "text/plain" },
    });
  }
}

/** Cache first for immutable build output and floor data. */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      try {
        await cache.put(request, response.clone());
      } catch {
        // Ignore cache write failures; the network response still works.
      }
    }
    return response;
  } catch {
    // Offline cache miss: answer instead of rejecting respondWith.
    return new Response("Resource unavailable offline", {
      status: 503,
      headers: { "Content-Type": "text/plain" },
    });
  }
}

/** Settles with the promise, or rejects after `ms` milliseconds. */
function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Network timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Cache key for navigations: the URL without query string or hash. */
function stripQuery(rawUrl) {
  const url = new URL(rawUrl);
  url.search = "";
  url.hash = "";
  return url.href;
}
