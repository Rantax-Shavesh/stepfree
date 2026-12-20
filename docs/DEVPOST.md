# Devpost submission copy

Links: live demo https://rantax-shavesh.github.io/stepfree/ · code https://github.com/Rantax-Shavesh/stepfree

## Title

StepFree

## Tagline

Step-free routes inside your school, not just floor plans.

## Inspiration

Schools are full of stairs. A student on crutches, a wheelchair user, or a visiting parent has no reliable way to know which entrance is step-free or whether the elevator is working today. We wanted a route planner that treats accessible paths as the default, not an afterthought.

## What it does

StepFree plans step-free routes inside a school. Pick a start and a destination, and it draws the route on an interactive floor plan, lists turn-by-turn steps, shows the distance, and handles floor changes through the elevator. A toggle simulates the elevator being out of service, and the app says honestly when no step-free route exists - with an option to see the stairs route instead. Schools can also edit the map: add or move places, connect them, and report issues like a blocked ramp, all saved in the browser.

## How we built it

The school is modeled as a weighted graph: rooms, hallways, entrances, stairs and elevators are nodes; walkable connections are edges with an accessibility flag. Stair edges are marked inaccessible and dropped in step-free mode; elevator edges connect floors. Routing is A* with a straight-line heuristic plus a floor-change penalty, implemented with a small binary min-heap in TypeScript. The UI is Next.js (App Router) with Tailwind CSS, the floor plan is an SVG overlay so markers line up exactly, and the routing logic is covered by Vitest tests.

## Challenges we ran into

- Making the floor plan and the graph share one coordinate space so routes line up exactly.
- Handling the "no step-free route" state honestly instead of sending someone into a stairwell.
- Keeping the scope small enough to finish: routing and outage simulation first, editing and reports later.

## Accomplishments

- A working cross-floor step-free route with a real A* implementation.
- An elevator-outage simulation that turns a normal app into a useful accessibility tool.
- Tested routing edge cases: same floor, cross floor, closed elevator, stairs fallback, unreachable destination.

## What we learned

Graph modeling and A* are only half the problem - the product is the honesty of the route it gives you. Accessibility features are mostly about what the app says when things go wrong.

## What's next

- Let schools upload their own floor plans and place rooms in an editor.
- Student reports for broken elevators, blocked ramps, and temporary closures.
- Offline/PWA support so the route works when the school Wi-Fi does not.

## Built with

next.js, typescript, tailwind css, vitest, svg
