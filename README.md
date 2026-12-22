# StepFree

Step-free routes inside your school, not just floor plans.

StepFree is an offline-ready web app that plans step-free routes inside a school, across floors and around elevator outages, for students on crutches or in wheelchairs, visitors, and the staff who give them directions.

[![Deploy to GitHub Pages](https://github.com/Rantax-Shavesh/stepfree/actions/workflows/deploy.yml/badge.svg)](https://github.com/Rantax-Shavesh/stepfree/actions/workflows/deploy.yml)

[Live demo](https://rantax-shavesh.github.io/stepfree/) · [Watch the demo](demo.mp4) · [Repository](https://github.com/Rantax-Shavesh/stepfree)

Built for Cosmo Hacks 2026.

## Judge quick start

1. Open the [live demo](https://rantax-shavesh.github.io/stepfree/).
2. Press **Cross-floor demo** to route Science Lab 101 to Room 211 through Elevator B.
3. Turn on **Elevator B is out of service** in the route panel.
4. Watch the route reroute through Elevator A. The **Elevator outage** and **Same floor** presets show the other two scenarios.

## Screenshots

![Cross-floor step-free route from Science Lab 101 to Room 211](docs/screenshots/route.png)
*A cross-floor step-free route: Science Lab 101 to Room 211 via Elevator B, with one outage toggle per elevator in the panel.*

![Elevator outage state](docs/screenshots/outage.png)
*Elevator B out of service: it is marked closed on the map and the route reroutes through Elevator A.*

![Map editor](docs/screenshots/editor.png)
*The map editor: rename a place, change its type, manage its connections, and import or export the school as JSON.*

## The problem

Schools are built around stairs. Students on crutches or in wheelchairs, visitors, and staff who cannot take stairs have no reliable way to find a step-free path through the building. A floor plan shows rooms, not routes, and an elevator outage can turn a normal trip into a dead end.

## Who it is for

- Students who use wheelchairs, crutches, or other mobility aids
- Visitors and families who do not know the building
- Staff and event organizers who need to give accessible directions

## What we built

StepFree is a web app that plans step-free routes inside a school. You pick where you are and where you are going, and it draws the route on an interactive floor plan with turn-by-turn steps, distance, and floor changes.

### Features

- **Step-free A\* routing across floors.** Stairs are skipped by default, and the route can cross between floors through an elevator.
- **Elevator outage simulation.** There are two elevators (A and B), each with its own "out of service" toggle. Taking one out closes its cross-floor edges and re-runs the route, which reroutes through the other elevator; when every elevator is out, the app says no step-free route remains and offers the stairs route instead.
- **Issue reports.** Report a broken elevator, blocked ramp, closed entrance, or another problem. Reported places are avoided when routing, marked on the map, and stored in the browser.
- **Map editor.** Add places, drag them, connect them, rename or delete them, and export the edited school as JSON - or import a previously exported JSON back into the editor. Edits are saved in the browser.
- **Interactive, zoomable floor plan.** Zoom with the buttons or the mouse wheel, pan by dragging, switch floors, and see the route overlaid on the plan.
- **Route steps and distance.** A numbered step list, total distance in meters, the number of floors, and badges for elevator or stairs use.
- **Quick route presets.** One click for a cross-floor demo, the elevator outage, or a same-floor route - handy for trying the app without hunting through the pickers.
- **Shareable routes.** The address bar always encodes the current route (start, destination, floor, elevator state), so a route can be sent to a classmate. **Copy link** copies it, and falls back to a selectable link field when the clipboard is unavailable.
- **Installable, offline-ready (PWA).** A web manifest with SVG, PNG and maskable icons plus a service worker precache the app shell, both floor plans, and the manifest icons, so the planner keeps working offline once it has been visited. Navigations are network-first with a cached fallback; floor plans and build assets are cache-first. The worker registers in production builds only. On supported browsers an **Install app** button appears in the header, and an offline chip shows when the connection drops.
- **Responsive layout.** The two-column desktop layout stacks on phones, and the map frames the route on small screens so it stays readable.
- **Fictional demo school with seeded data.** The demo runs on Cedar Grove High School, a two-floor school defined in `seed/school.ts`.

## Accessibility

- **Keyboard map nodes.** In edit mode each place on the map is a focusable button that responds to Enter and Space, and every floor, zoom and edit control has an accessible name.
- **Dialog focus handling.** The QR and report dialogs trap Tab, close on Escape, keep the page behind them inert, and restore focus to the control that opened them (`lib/use-modal-dialog.ts`).
- **Captioned demo.** `demo.mp4` has burned-in captions and `demo.srt` ships with the repo.
- **axe-clean.** The interface was audited with axe and reported zero violations.

## How it works

### Graph model

The school is a weighted graph.

- **Nodes** are places: rooms, hallways, entrances, exits, restrooms, ramps, stairs, and the elevators. Each node has a floor, a label, and x/y coordinates in the same space as the floor plan.
- **Edges** are walkable connections between places, labeled as hallway, door, elevator, or stairs. Each edge has an `accessible` flag and an optional explicit distance.

Stairs edges are marked `accessible: false`, so step-free mode drops them along with any other inaccessible edge. Each elevator is a pair of nodes (one per floor) joined by a cross-floor elevator edge, and that is how a route crosses floors. An edge costs its explicit distance when one is set, otherwise the straight-line distance between its nodes; cross-floor edges without a distance cost a fixed floor penalty.

### A\* search

`findRoute` in `lib/graph.ts` runs A\* over that graph:

- The open set is a binary min-heap ordered by `f = g + h`.
- `g` is the cost from the start node.
- `h` is the straight-line distance to the destination on the same floor, plus a small per-floor term for floor changes, so it never overestimates the real cost.
- The search expands the cheapest node, stops when it pops the destination, and rebuilds the path from the came-from map.
- The path is then turned into numbered steps: start, elevator or ramp cues, floor changes, and arrival.

For persistence, URL state, the component map and deployment, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tech stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Vitest

## Getting started

You need Node.js and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000 in your browser.

```bash
npm test       # run the test suite with Vitest
npm run build  # production build
```

## Demo video

A 2-minute narrated walkthrough with burned-in captions is included in the repo: [demo.mp4](demo.mp4) (captions also in [demo.srt](demo.srt)). It was generated from the running app with the pipeline in `scripts/demo/` (Playwright capture with scene marks, edge-tts narration, ffmpeg assembly).

## Project structure

```
CosmoHacks2026-StepFree/
├── .github/
│   └── workflows/
│       └── deploy.yml
├── app/
│   ├── apple-icon.png
│   ├── globals.css
│   ├── icon.svg
│   ├── layout.tsx
│   ├── manifest.ts
│   └── page.tsx
├── components/
│   ├── InstallPrompt.tsx
│   ├── MapEditorPanel.tsx
│   ├── OfflineIndicator.tsx
│   ├── ReportDialog.tsx
│   ├── RoutePanel.tsx
│   ├── SchoolMap.tsx
│   ├── ServiceWorkerRegister.tsx
│   └── StepFreeApp.tsx
├── docs/
│   ├── screenshots/
│   │   ├── editor.png
│   │   ├── outage.png
│   │   └── route.png
│   ├── AI_USAGE.md
│   ├── ARCHITECTURE.md
│   ├── DEMO_SCRIPT.md
│   ├── DEVPOST.md
│   ├── SUBMISSION.md
│   └── WORKSHOP_BONUS.md
├── lib/
│   ├── base-path.ts
│   ├── graph.ts
│   ├── map-edits.ts
│   ├── reports.ts
│   ├── types.ts
│   └── url-state.ts
├── public/
│   ├── floors/
│   │   ├── floor-1.svg
│   │   └── floor-2.svg
│   ├── icons/
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   └── icon-maskable-512.png
│   ├── screenshots/
│   │   ├── editor.png
│   │   └── route.png
│   └── sw.js
├── scripts/
│   └── demo/
│       ├── assemble.mjs
│       ├── capture.cjs
│       ├── captions.mjs
│       ├── make-audio.mjs
│       └── segments.json
├── seed/
│   └── school.ts
├── tests/
│   ├── components/
│   │   ├── install-prompt.test.tsx
│   │   ├── offline-indicator.test.tsx
│   │   ├── report-dialog.test.tsx
│   │   ├── route-panel.test.tsx
│   │   └── school-map.test.tsx
│   ├── graph.test.ts
│   ├── manifest.test.ts
│   ├── map-edits.test.ts
│   ├── reports.test.ts
│   └── url-state.test.ts
├── demo.mp4
├── demo.srt
├── LICENSE
├── README.md
├── STATUS.md
├── TASKS.md
├── next-env.d.ts
├── next.config.mjs
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── vitest.config.mts
```

Generated folders (`.next/`, `out/`, `demo-out/`, `node_modules/`) are omitted.

## Demo data

Cedar Grove High School is a fictional two-floor school. Its rooms, connections, and floor plans are made up for the demo and do not describe a real building. To try StepFree on another school, replace the seeded data in `seed/school.ts` with that school's places and connections.

## Editing the map

Click **Edit map** above the floor plan to open the editor. In Select mode you can drag places and edit their name, type, and connections in the panel. Add place mode drops a new place wherever you click, and Connect mode links two places (across floors only through an elevator or the stairs). Edits are saved in this browser; **Export JSON** downloads the current school and **Import JSON** loads an exported school back in, so an edited map can replace the seed data.

## Project docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) - graph model, A\* routing, persistence, URL state, component map and deployment.
- [TASKS.md](TASKS.md) - backlog: done, blocked on owner.
- [STATUS.md](STATUS.md) - consolidated build status and the wave stats table.
- [docs/SUBMISSION.md](docs/SUBMISSION.md) - Cosmo Hacks 2026 submission checklist.
- [docs/WORKSHOP_BONUS.md](docs/WORKSHOP_BONUS.md) - workshop bonus recovery plan.
- [docs/AI_USAGE.md](docs/AI_USAGE.md) - what AI tools were used and how their work was reviewed.
