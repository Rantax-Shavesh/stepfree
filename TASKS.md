# Tasks

Living backlog for StepFree. Checked items are in the repo; unchecked items are still open.

## Done

- [x] A\* step-free routing across floors (`lib/graph.ts`)
- [x] Elevator outage simulation with stairs fallback
- [x] Elevator outage visualization: closed elevator marked on the map, warning badge, "no step-free route" panel (`components/SchoolMap.tsx`, `components/RoutePanel.tsx`)
- [x] Issue reports with optional photo (`lib/reports.ts`)
- [x] Map editor: add, move, connect, rename, delete places, export JSON
- [x] JSON import of an exported school map (`components/MapEditorPanel.tsx`)
- [x] Shareable URLs for the current route (`lib/url-state.ts`)
- [x] Copy-link button with a manual-copy fallback when the clipboard is unavailable
- [x] Quick route presets: cross-floor demo, elevator outage, same floor
- [x] Mobile layout: stacked panels, route framing on small screens, larger touch targets
- [x] PWA / offline support: web manifest, service worker with app-shell precache and offline fallback, install prompt and offline indicator
- [x] Manifest tests (`tests/manifest.test.ts`)
- [x] Demo video with captions (`demo.mp4`, `demo.srt`)
- [x] GitHub Pages deployment (`.github/workflows/deploy.yml`)
- [x] Component tests for the interactive UI (`tests/components/`; routing and storage logic were already covered)
- [x] Explicit precache of both floor plans and the manifest icons in the service worker
- [x] Dual elevators (A and B), one outage toggle per elevator, and automatic rerouting through the other one
- [x] Shareable per-elevator outage state (`elevatorsOut` edge ids, with legacy `elevatorOut=1` links still honored)
- [x] Vitest suite across 13 files (`tests/`), all passing
- [x] Submission package: Devpost copy, submission checklist, prize notes, workshop bonus plan and the README quick start (`docs/DEVPOST.md`, `docs/SUBMISSION.md`, `docs/PRIZES.md`, `docs/WORKSHOP_BONUS.md`, `README.md`)

## Blocked on owner

- [ ] Upload the demo video to YouTube (unlisted) - needs the owner's account
- [ ] Submit the project on Devpost - needs the owner's account, division and country (see [docs/SUBMISSION.md](docs/SUBMISSION.md))
- [ ] Submit workshop attendance forms - needs the owner's attendance details, after watching the recordings and writing takeaways (see [docs/WORKSHOP_BONUS.md](docs/WORKSHOP_BONUS.md))
