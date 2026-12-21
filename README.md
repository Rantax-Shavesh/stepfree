# StepFree

Accessible routes inside your school.

Live demo: https://rantax-shavesh.github.io/stepfree/ · Repository: https://github.com/Rantax-Shavesh/stepfree

## The problem

Schools are built around stairs. Students on crutches or in wheelchairs, visitors, and staff who cannot take stairs have no reliable way to find a step-free path through the building. A floor plan shows rooms, not routes, and a single elevator outage can turn a normal trip into a dead end.

## Who it is for

- Students who use wheelchairs, crutches, or other mobility aids
- Visitors and families who do not know the building
- Staff and event organizers who need to give accessible directions

## What we built

StepFree is a web app that plans step-free routes inside a school. You pick where you are and where you are going, and it draws the route on an interactive floor plan with turn-by-turn steps, distance, and floor changes.

### Features

- **Step-free A\* routing across floors.** Stairs are skipped by default, and the route can cross between floors through the elevator.
- **Elevator outage simulation.** The "Elevator A is out of service" toggle closes the elevator edge and re-runs the route. If no step-free route remains, the app says so and offers the stairs route instead.
- **Issue reports.** Report a broken elevator, blocked ramp, closed entrance, or another problem. Reported places are avoided when routing, marked on the map, and stored in the browser.
- **Map editor.** Add places, drag them, connect them, rename or delete them, and export the edited school as JSON. Edits are saved in the browser.
- **Interactive, zoomable floor plan.** Zoom with the buttons or the mouse wheel, pan by dragging, switch floors, and see the route overlaid on the plan.
- **Route steps and distance.** A numbered step list, total distance in meters, the number of floors, and badges for elevator or stairs use.
- **Shareable routes.** The address bar always encodes the current route (start, destination, floor, elevator state), so a route can be sent to a classmate.
- **Fictional demo school with seeded data.** The demo runs on Cedar Grove High School, a two-floor school defined in `seed/school.ts`.

## How it works

### Graph model

The school is a weighted graph.

- **Nodes** are places: rooms, hallways, entrances, exits, restrooms, ramps, stairs, and the elevator. Each node has a floor, a label, and x/y coordinates in the same space as the floor plan.
- **Edges** are walkable connections between places, labeled as hallway, door, elevator, or stairs. Each edge has an `accessible` flag and an optional explicit distance.

Stairs edges are marked `accessible: false`, so step-free mode drops them along with any other inaccessible edge. Elevator edges connect the elevator node on one floor to the elevator node on the other, which is how a route crosses floors. An edge costs its explicit distance when one is set, otherwise the straight-line distance between its nodes; cross-floor edges without a distance cost a fixed floor penalty.

### A\* search

`findRoute` in `lib/graph.ts` runs A\* over that graph:

- The open set is a binary min-heap ordered by `f = g + h`.
- `g` is the cost from the start node.
- `h` is the straight-line distance to the destination on the same floor, plus a small per-floor term for floor changes, so it never overestimates the real cost.
- The search expands the cheapest node, stops when it pops the destination, and rebuilds the path from the came-from map.
- The path is then turned into numbered steps: start, elevator or ramp cues, floor changes, and arrival.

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
npm test       # run the routing tests with Vitest
npm run build  # production build
```

## Demo video

A 2-minute narrated walkthrough with burned-in captions is included in the repo: [demo.mp4](demo.mp4) (captions also in [demo.srt](demo.srt)). It was generated from the running app with the pipeline in `scripts/demo/` (Playwright capture with scene marks, edge-tts narration, ffmpeg assembly).

## Project structure

```
CosmoHacks2026-StepFree/
├── app/
│   ├── globals.css
│   ├── icon.svg
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── MapEditorPanel.tsx
│   ├── ReportDialog.tsx
│   ├── RoutePanel.tsx
│   ├── SchoolMap.tsx
│   └── StepFreeApp.tsx
├── docs/
│   ├── AI_USAGE.md
│   ├── DEMO_SCRIPT.md
│   ├── DEVPOST.md
│   └── SUBMISSION.md
├── lib/
│   ├── graph.ts
│   ├── map-edits.ts
│   ├── reports.ts
│   └── types.ts
├── public/
│   └── floors/
│       ├── floor-1.svg
│       └── floor-2.svg
├── seed/
│   └── school.ts
├── tests/
│   ├── graph.test.ts
│   ├── map-edits.test.ts
│   └── reports.test.ts
├── LICENSE
├── README.md
├── next.config.mjs
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
└── tsconfig.json
```

## Demo data

Cedar Grove High School is a fictional two-floor school. Its rooms, connections, and floor plans are made up for the demo and do not describe a real building. To try StepFree on another school, replace the seeded data in `seed/school.ts` with that school's places and connections.

## Editing the map

Click **Edit map** above the floor plan to open the editor. In Select mode you can drag places and edit their name, type, and connections in the panel. Add place mode drops a new place wherever you click, and Connect mode links two places (across floors only through the elevator or the stairs). Edits are saved in this browser, and Export JSON downloads the current school so it can replace the seed data.
