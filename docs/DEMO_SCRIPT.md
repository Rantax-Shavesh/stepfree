# Demo video script (2:45)

Record at 1080p, show the real app working, and keep the cursor deliberate.

## 0:00-0:15 - The problem

> For most of us, getting to class is just walking. But for a student on crutches, in a wheelchair, or a parent visiting for the first time, a school can be a maze with dead ends. Floor plans show rooms - not routes - and an elevator outage can break the whole trip.

Show: the app on screen, Ground Floor plan, slowly panning.

## 0:15-0:30 - The solution

> This is StepFree. It plans routes inside a school that avoid stairs. You pick where you are and where you are going, and it finds a step-free path - across floors if it has to.

Show: header + "Plan a step-free route" panel.

## 0:30-1:30 - Live demo

1. Set From = Science Lab 101, To = Room 211.
2. Point at the route line on the Ground Floor, then the Upper Floor tab (the green dot shows the route continues there).
3. Read two route steps aloud: "Enter Elevator B", "Take Elevator B up to Floor 2".
4. Zoom in with the mouse wheel and drag the plan; hit reset.
5. Flip "Elevator B is out of service": the route immediately reroutes through Elevator A.
6. Flip "Elevator A is out of service" too: the warning "No step-free route right now" appears. Click "Show stairs route" and point at the stairs segment.

> The route crosses floors through an elevator. Take that one out and StepFree reroutes through the other elevator - the school has two. Take both out and it tells us there is no step-free route instead of quietly sending us into a stairwell.

## 1:30-2:05 - How it was built

> The school is a graph: rooms, hallways, stairs and elevators are nodes, and walkable connections are edges. Stair edges are marked inaccessible, so step-free mode drops them. Routing is A* with a straight-line heuristic, written in TypeScript and tested with Vitest. The app is Next.js and Tailwind, and the floor plan is an SVG overlay so routes line up exactly with the drawing.

Show: quick cut to `lib/graph.ts`, then `npm test` passing.

## 2:05-2:30 - Impact

> StepFree is for students with mobility needs, injured students, visitors, and staff who give directions. Next we want schools to add their own floor plans, students to report broken elevators, and routes to update when something changes.

## 2:30-2:45 - Close

> StepFree - because the shortest path isn't the only path.

Show: StepFree header, repo URL, team name.

## Checklist before uploading

- Video is 2-3 minutes and opens without an account.
- Every feature shown is actually working.
- AI use is disclosed in the Devpost text and README.
- Upload as unlisted YouTube or a public link, then paste it into Devpost.
