import { toSearch, type RouteParams } from "./url-state";

/** Trims trailing slashes so `${origin}${basePath}/` never doubles up. */
function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

/**
 * Share link that opens the app on one place, used by the map editor's QR
 * dialog: the place becomes the route start.
 */
export function placeUrl(origin: string, basePath: string, nodeId: string): string {
  return `${trimTrailingSlashes(origin)}${trimTrailingSlashes(basePath)}/?from=${nodeId}`;
}

/**
 * Share link for the current route. It mirrors what the app writes into the
 * address bar, so a printed QR reproduces the route, not just the page.
 */
export function routeUrl(origin: string, basePath: string, params: RouteParams): string {
  const search = toSearch(params);
  return `${trimTrailingSlashes(origin)}${trimTrailingSlashes(basePath)}/${search ? `?${search}` : ""}`;
}
