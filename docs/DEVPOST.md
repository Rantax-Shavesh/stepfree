# Devpost submission copy

Links: live demo https://rantax-shavesh.github.io/stepfree/ · code https://github.com/Rantax-Shavesh/stepfree

StepFree plans step-free routes inside a school - across floors, around elevator outages - and draws the path on an interactive floor plan for students on crutches or in wheelchairs, visitors, and the staff who give them directions.

## Title

StepFree

## Tagline

- **Option A (current):** Step-free routes inside your school, not just floor plans.
- **Option B:** Step-free school routes that survive an elevator outage.

## Try it

- Live demo: https://rantax-shavesh.github.io/stepfree/
- Code: https://github.com/Rantax-Shavesh/stepfree

Three clicks to the core idea:

1. Open the demo and press **Cross-floor demo** - Science Lab 101 to Room 211, through Elevator B.
2. Press **Elevator outage** - Elevator B goes out of service and the same trip reroutes through Elevator A.
3. Press **Same floor** - a short route that never needs an elevator.

You can also flip **Elevator B is out of service** yourself, or flip both elevators to see the honest no-route state with the stairs route offered instead.

## Who it's for

- Students who use wheelchairs, crutches, or other mobility aids.
- Visitors, families and incoming students on their first trip through the building.
- Staff and event organizers who need to give accessible directions.
- Schools that want to publish their own accessible map: the editor exports and imports the whole school as JSON.

## Inspiration

Schools are full of stairs. A student on crutches, a wheelchair user, or a visiting parent has no reliable way to know which entrance is step-free or whether the elevator is working today. We wanted a route planner that treats accessible paths as the default, not an afterthought.

## What it does

StepFree plans step-free routes inside a school. Pick a start and a destination, and it draws the route on an interactive floor plan, lists turn-by-turn steps, shows the distance and floor changes, and names the elevator it uses. Each elevator has its own out-of-service toggle: flip one and the route reroutes through the other; flip both and the app says no step-free route exists, with the stairs route offered instead. Reported problems - a broken elevator, a blocked ramp, a closed entrance - are avoided when routing and marked on the map. The map editor lets a school add, move, connect, rename or delete places, import and export the school as JSON, and share a place by QR code. Any route can be copied as a link or printed as a route card with a QR code, and once the app has been visited it installs as a PWA and keeps planning offline.

## Why it's different

- **School-specific and editable.** The graph is the building itself: rooms, hallways, entrances, ramps, stairs and elevators. A school can edit it, import a JSON map, or start from the seed data.
- **Outage-aware routing.** Elevators are part of the route, so an outage reroutes the plan instead of stranding it.
- **An honest no-route state.** When nothing step-free is left, the app says so and offers the stairs route rather than quietly sending someone into a stairwell.
- **Works offline.** A service worker precaches the app shell and both floor plans, because school Wi-Fi is exactly where you need directions.
- **QR and printable route cards.** Share a route as a link or QR code, or print it for a classroom door.

## How we built it

The school is modeled as a weighted graph: rooms, hallways, entrances, stairs and elevators are nodes; walkable connections are edges with an accessibility flag. Stair edges are marked inaccessible and dropped in step-free mode; elevator edges connect floors. Routing is A* with a straight-line heuristic plus a floor-change penalty, implemented with a small binary min-heap in TypeScript. The UI is Next.js (App Router) with Tailwind CSS, the floor plan is an SVG overlay so markers line up exactly, and the routing logic is covered by Vitest tests. A hand-written service worker precaches the shell and the floor plans for offline use, and the QR code and route card are SVG so they print crisply.

## Challenges we ran into

- Making the floor plan and the graph share one coordinate space so routes line up exactly.
- Handling the "no step-free route" state honestly instead of sending someone into a stairwell.
- Keeping the scope small enough to finish: routing and outage simulation first, editing and reports later.

## Accomplishments we're proud of

- A working cross-floor step-free route with a real A* implementation.
- An elevator-outage simulation that turns a normal app into a useful accessibility tool.
- Tested routing edge cases: same floor, cross floor, closed elevator, stairs fallback, unreachable destination.

## What we learned

Graph modeling and A* are only half the problem - the product is the honesty of the route it gives you. Accessibility features are mostly about what the app says when things go wrong.

## What's next

- Import a real school's floor plan image and trace it, instead of placing places on the seeded SVG.
- A shared, moderated report feed, so a school can act on a broken elevator instead of each browser keeping its own reports.
- Multi-building campuses, with accessible parking and transit stops as route endpoints.

## How we used AI

StepFree was built with an AI coding assistant, OpenCode with SubQ, used for scaffolding, pair programming on the UI and routing, test generation, and documentation drafts. Every AI-assisted change was reviewed by the developer before it landed. The full log is in [AI_USAGE.md](AI_USAGE.md).

## Team

Rantax-Shavesh - solo developer.

## Built with

next.js, typescript, tailwind css, vitest, svg, pwa, service worker, a*, github pages, accessibility
