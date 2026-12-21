# Architecture

StepFree is a static, client-side Next.js app. A school is a weighted graph, A\* plans a step-free route over it, and the route panel, the map editor and the issue reports all share the same in-browser state. There is no backend, no account and no database.

## Data flow

```
              seed/school.ts (Cedar Grove demo data)
                          │
                          ▼
        ┌──────── StepFreeApp (client state) ────────┐
        │ school · fromId · toId · avoidStairs       │
        │ elevatorsOut · reports · edit mode · floor │
        └───┬──────────────┬──────────────┬──────────┘
            │              │              │
            ▼              ▼              ▼
     lib/graph.ts     localStorage    URL search
     findRoute (A*)   stepfree.        ?from=&to=
            │         school.v1       &stairs=0
            │         stepfree.       &elevatorsOut=
            │         reports.v1      &floor=&edit=1
            ▼
      RouteResult
      ┌─────┴──────┐
      ▼            ▼
  RoutePanel   SchoolMap
  steps, dist  SVG route, floor tabs
```

## Graph model (`lib/types.ts`, `seed/school.ts`)

- A `School` has `floors` (level, name, plan SVG path), `nodes` and `edges`.
- `SchoolNode`: id, floor (1 or 2), kind (room, hallway, elevator, stairs, ramp, entrance, exit, restroom), label, x/y.
- `SchoolEdge`: id, from, to, kind (hallway, door, elevator, stairs), an `accessible` flag and an optional explicit `distance`.
- Coordinates use the same 1200x760 space as `public/floors/floor-{1,2}.svg`, so markers and the route overlay line up with the floor plan.
- Stairs edges are `accessible: false`. Step-free mode drops them (and any other inaccessible edge); elevator edges are what bridge floors.
- Edge cost: explicit `distance` when set (used for cross-floor edges), otherwise straight-line distance on the same floor, otherwise a fixed `FLOOR_PENALTY` (300) for a cross-floor edge.

## Routing (`lib/graph.ts`)

`findRoute(school, fromId, toId, options)` is A\* over the graph:

- `options`: `avoidStairs`, `closedEdgeIds`, `closedNodeIds`.
- `buildAdjacency` skips closed edges, closed nodes, and in step-free mode stairs and inaccessible edges, then builds a bidirectional adjacency list.
- The open set is a dependency-free binary min-heap ordered by `f = g + h`.
- `g` is the cost so far. `h` is admissible: straight-line distance when both nodes share a floor, otherwise `MIN_CROSS_FLOOR_COST` (20) per floor.
- The search pops the cheapest node, skips stale heap entries, stops when the destination is popped, and rebuilds the path from a came-from map.
- `describeRoute` turns the path into numbered steps (start, elevator or ramp cues, floor changes, arrival), the total distance, the floors touched, and `usesElevator` / `usesStairs` flags.
- It returns `null` when no route exists. The UI uses that honestly: when every elevator is out it offers the stairs route instead of silently routing through stairs.

Each elevator has its own outage toggle, which closes that elevator's cross-floor edges (its shaft is also marked closed on the map), and issue reports close the reported nodes. Both feed the same `RouteOptions` path, so taking one elevator out reroutes through the other one when it can.

## Persistence (localStorage)

Two versioned keys, each read and validated on load and written on change:

| Key | Contents | Module |
| --- | --- | --- |
| `stepfree.school.v1` | The edited `School` (floors, nodes, edges) | `lib/map-edits.ts` |
| `stepfree.reports.v1` | `SchoolReport[]`: id, nodeId, kind, note, createdAt, optional photo data URL | `lib/reports.ts` |

- Stored JSON is validated (`isSchool`, `isReport`) and falls back to the seed school or `[]` when it is malformed.
- Storage failures (quota full, storage blocked) are surfaced in the UI, not swallowed silently.
- A `storage` event listener keeps open tabs in sync.
- Report photos are downscaled to a 640px JPEG data URL before saving so they fit in the quota.
- Reports that point at deleted places are dropped automatically.

## URL state (`lib/url-state.ts`)

The address bar always describes the current view, so any route is shareable:

- `from`, `to`: place ids.
- `stairs=0`: the user allowed stairs (omitted while step-free is on).
- `elevatorsOut`: the cross-floor elevator edge ids that are out of service (for example `e-elevator-1-2,e-elevator-b-1-2`). Older links carried elevator node ids; `StepFreeApp` normalizes both forms on load.
- `elevatorOut=1`: legacy flag for "every elevator is out". It is still read from old links and written when all elevators are out.
- `floor=1|2`: the visible floor.
- `edit=1`: the map editor is open.

`toSearch` writes the query with `history.replaceState` (no navigation history spam); `parseRouteParams` reads it on load. A shared link wins over the default start and destination, and ids that do not exist in the loaded school are ignored.

## Component map

| File | Role |
| --- | --- |
| `app/page.tsx` | Server entry: renders `StepFreeApp` with the seeded school. |
| `app/layout.tsx` | Fonts, metadata, viewport theme color and global styles; mounts `ServiceWorkerRegister`. |
| `app/manifest.ts` | Web app manifest metadata route (name, icons, standalone display, base-path-aware `id`/`scope`/`start_url`). |
| `components/StepFreeApp.tsx` | Client orchestrator: owns school, route ends, toggles, reports and editor state; wires persistence and URL sync; runs `findRoute`; builds the quick route presets and handles JSON import. |
| `components/SchoolMap.tsx` | SVG floor plan with pan/zoom, floor tabs, route overlay, node markers, report marks, the elevator-closed overlay and editor interactions. |
| `components/RoutePanel.tsx` | Start/destination pickers, swap, quick route presets, step-free and per-elevator outage toggles, route steps, distance, badges, copy link with a manual-copy fallback, and the outage / "no route" states. |
| `components/MapEditorPanel.tsx` | Select/add/connect modes, place details, connection list, reset, and JSON export/import. |
| `components/ReportDialog.tsx` | Accessible modal to file a report at a place, with an optional photo. |
| `components/InstallPrompt.tsx` | Header "Install app" button: listens for `beforeinstallprompt`, hides when the app already runs standalone (or on iOS, which has no event) and after the prompt is used or dismissed; renders nothing otherwise. |
| `components/OfflineIndicator.tsx` | Header chip shown only while `navigator.onLine` is false ("Offline - routes still work"). |
| `components/ServiceWorkerRegister.tsx` | Client-only service worker registration, update handling and dev cleanup; renders nothing. |
| `public/sw.js` | Hand-written service worker: app-shell precache (plus both floor plans and the manifest icons), offline navigation fallback, cache-first static assets. |

State is owned by `StepFreeApp`; the other components are presentational and receive props. `app/page.tsx` stays a server component and `"use client"` starts at `StepFreeApp`.

## Rendering and assets

- The floor plan SVG sits under a coordinate layer in one SVG, so the route polyline, markers and the plan share a single transform.
- `SchoolMap` prefixes the plan path with `NEXT_PUBLIC_BASE_PATH`, which is required for `/floors/*.svg` to resolve when the app is served from a subpath.

## Static export and GitHub Pages

`next.config.mjs` switches behavior when `GITHUB_PAGES=true`:

- `output: "export"` - fully static HTML/JS in `out/`.
- `basePath: "/stepfree"` - the app is served at `https://rantax-shavesh.github.io/stepfree/`.

Everything is client-side, so the export loses nothing: there are no route handlers, server actions or dynamic server data.

`.github/workflows/deploy.yml` runs on pushes to `main` (and manually):

1. `npm ci`, then `npm run build` with `GITHUB_PAGES=true` and `NEXT_PUBLIC_BASE_PATH=/stepfree`.
2. `actions/configure-pages` and `upload-pages-artifact` publish the `out/` directory.
3. `actions/deploy-pages` deploys it to GitHub Pages.

Local development and tests run without the flag, so no basePath applies at `http://localhost:3000`.

## PWA and offline

The app ships a web manifest and a hand-written service worker; there is no PWA framework.

### Manifest (`app/manifest.ts`)

- A metadata route (`dynamic = "force-static"` so the static export emits it) with name/short name "StepFree", `display: "standalone"`, `background_color: "#F4F6F1"`, `theme_color: "#13251E"` and a full icon set: the SVG mark (`sizes: "any"`), PNG 192x192 and 512x512 icons, and a 512x512 maskable PNG (`public/icons/`).
- `lang: "en"`, `orientation: "any"` and `categories: ["education", "navigation"]` describe the app, and two wide 1920x1080 `screenshots` (`public/screenshots/route.png`, `editor.png`) feed Chrome's richer install dialog.
- `shortcuts` add long-press actions: "Plan a route" opens `?from=f1-lab&to=f2-211` and "Edit the school map" opens the app root, both with the 192x192 icon.
- `app/apple-icon.png` (180x180) is the iOS home-screen icon, and `app/layout.tsx` sets `appleWebApp` metadata (capable, title "StepFree") because iOS ignores most of the manifest.
- `resolveBasePath()` is the single source of truth for URLs inside the manifest: `NEXT_PUBLIC_BASE_PATH` when set (trailing slashes trimmed), else `/stepfree` when `GITHUB_PAGES=true`, else `""`. `id`, `scope` and `start_url` all use that app scope, so an installed app opens at the right subpath.
- `app/layout.tsx` also exports a `viewport` with `themeColor: "#13251E"`.

### Service worker (`public/sw.js`)

- **Base-path handling:** the scope comes from the registration, not a hard-coded path. `SHELL_URL` is `./` resolved against `self.registration.scope`, and `BASE_PATH` is that scope's pathname without the trailing slash. The same file works at `/` and under `/stepfree/`.
- **Install (precache):** fetch the shell HTML with `cache: "reload"`, store it, regex-parse its `src`/`href` URLs, keep only same-origin URLs inside the base path, strip query/hash, and cache each asset independently. `EXTRA_PRECACHE` also caches both floor plans (`floors/floor-1.svg`, `floors/floor-2.svg` - the map loads them as `<image href>`, so the shell HTML never references them) and the manifest icons (`icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`), resolved against the shell URL so the list is base-path aware. Every asset has its own try/catch, so one bad asset cannot abort the install; a failed shell fetch does reject it on purpose so the previous worker and cache keep serving.
- **Fetch strategy:**
  - Navigations: network-first with a 3 s timeout; cache fallback on timeout, network error or a non-OK response; then the precached shell; then a 503. Navigation cache keys strip query and hash, so `?from=` / `?to=` permutations cannot grow the cache without bound.
  - `/_next/static/` and `/floors/`: cache-first, since build output is content-hashed and floor plans are static. An offline miss resolves with a 503 instead of rejecting.
  - Other requests: default browser handling (the handler returns early).
- **Cache versioning:** caches are named `stepfree-<CACHE_VERSION>` (`stepfree-v3` today). `activate` deletes only `stepfree-*` caches that are not current - other apps on the origin keep theirs - then claims clients. Bump `CACHE_VERSION` whenever the cached shell changes meaningfully.

### Update flow (`components/ServiceWorkerRegister.tsx`)

- Registers `${NEXT_PUBLIC_BASE_PATH}/sw.js` with scope `${NEXT_PUBLIC_BASE_PATH}/`, in production builds only and only in a secure context (`window.isSecureContext`).
- In development it unregisters existing workers for that scope instead, so stale dev chunks are never pinned by an old cache.
- A new worker waits (`skipWaiting` is opt-in): the page posts `SKIP_WAITING` and reloads once on `controllerchange`, only when a controller already existed, so the first install does not reload.
- `registration.update()` runs on `visibilitychange`, so a long-lived tab picks up a deploy when it returns to the foreground.

## Tests

Vitest (`tests/`), 10 test files, all passing:

- `graph.test.ts` - same-floor routes, cross-floor via an elevator, each elevator closed in turn (the route crosses through the other one), all elevators closed, stairs fallback, stairs never used in step-free mode, report-closed nodes, step text, and a full cross-check against an independent Dijkstra for every pair and option combination.
- `map-edits.test.ts` - school validation, place CRUD, connection rules, default route ends, storage round-trip and failure handling.
- `reports.test.ts` - report validation, storage round-trip and failure handling, id generation.
- `url-state.test.ts` - URL parsing, round-trip and default omission.
- `manifest.test.ts` - manifest URLs at the root, the GitHub Pages fallback, a configured base path, and the installability fields.
- `components/route-panel.test.tsx` - route summary and steps, the no-route card and stairs button, report list and removal, endpoint warnings, blocked storage and opening the report dialog.
- `components/school-map.test.tsx` - floor tabs, keyboard-reachable editor nodes (Enter selects, arrow keys move), and the route polyline drawn on the active floor only.
- `components/report-dialog.test.tsx` - submit validation, kind options filtered by place type, Escape to close, and focus returning to the trigger.
- `components/install-prompt.test.tsx` - the install button appears on `beforeinstallprompt` (including a prompt captured before mount), `prompt()` runs once and hides the button, a dismissed choice keeps it hidden until a new prompt, a failed `prompt()` does not leak an unhandled rejection, `appinstalled` hides it, the iOS Add to Home Screen hint replaces it, and nothing shows when already standalone.
- `components/offline-indicator.test.tsx` - an empty status region while online, the connection state read on mount, wording that only promises cached routes when a service worker controls the page, and the region clearing when the browser comes back online.

## Constraints and non-goals

- Per-browser data: edits and reports are not synced between devices or users (no backend).
- Two floors (1 and 2), two elevators (A and B) and one stairwell in the demo school; the graph model supports more nodes, but `FloorLevel` is limited to floors 1-2.
- No authentication and no floor plan upload; floor plans are static SVGs.
