import { describe, expect, it } from "vitest";
import { analyzeOutage, MIN_DETOUR_DISTANCE } from "../lib/reachability";
import type { School } from "../lib/types";
import { cedarGrove } from "../seed/school";

const elevatorAEdgeIds = ["e-elevator-1-2"];
const elevatorBEdgeIds = ["e-elevator-b-1-2"];
const allElevatorEdgeIds = [...elevatorAEdgeIds, ...elevatorBEdgeIds];
const places = cedarGrove.nodes.filter((node) => node.kind !== "hallway");

/** Two ways from the entrance to one room: a direct door and a longer loop. */
function twoPathSchool(viaDistance: number): School {
  return {
    id: "two-path",
    name: "Two Path School",
    floors: [{ level: 1, name: "Ground Floor", plan: "/floors/floor-1.svg" }],
    nodes: [
      { id: "entrance", floor: 1, kind: "entrance", label: "Entrance", x: 0, y: 0 },
      { id: "room", floor: 1, kind: "room", label: "Room", x: 0, y: 0 },
      { id: "via", floor: 1, kind: "hallway", label: "Hall", x: 0, y: 0 },
    ],
    edges: [
      { id: "direct", from: "entrance", to: "room", accessible: true, kind: "door", distance: 10 },
      { id: "via-a", from: "entrance", to: "via", accessible: true, kind: "hallway", distance: viaDistance },
      { id: "via-b", from: "via", to: "room", accessible: true, kind: "hallway", distance: viaDistance },
    ],
  };
}

describe("analyzeOutage", () => {
  it("reports no impact when no elevator is out", () => {
    const impact = analyzeOutage(cedarGrove, { closedEdgeIds: [] });

    expect(impact.unreachable).toEqual([]);
    expect(impact.detours).toEqual([]);
    expect(impact.totalPlaces).toBe(places.length);
  });

  it("keeps every place reachable through the other elevator and lists the detours", () => {
    const impact = analyzeOutage(cedarGrove, { closedEdgeIds: elevatorAEdgeIds });

    // Elevator B still crosses the floors, so nothing is lost - it only costs distance.
    expect(impact.unreachable).toEqual([]);
    expect(impact.detours.length).toBeGreaterThan(0);
    for (const detour of impact.detours) {
      expect(detour.node.floor).toBe(2);
      expect(detour.extra).toBeGreaterThanOrEqual(MIN_DETOUR_DISTANCE);
    }
    // Worst first.
    const extras = impact.detours.map((detour) => detour.extra);
    expect([...extras].sort((a, b) => b - a)).toEqual(extras);
    expect(impact.detours.map((detour) => detour.node.id)).toContain("f2-211");
  });

  it("treats the other elevator's outage the same way", () => {
    const impact = analyzeOutage(cedarGrove, { closedEdgeIds: elevatorBEdgeIds });

    expect(impact.unreachable).toEqual([]);
    // The east-side places lose their shortest path when Elevator B closes.
    expect(impact.detours.map((detour) => detour.node.id)).toContain("f2-counselor");
    for (const detour of impact.detours) {
      expect(detour.extra).toBeGreaterThanOrEqual(MIN_DETOUR_DISTANCE);
    }
  });

  it("makes the upper floor unreachable when both elevators are out", () => {
    const impact = analyzeOutage(cedarGrove, { closedEdgeIds: allElevatorEdgeIds });

    const upperFloor = places.filter((node) => node.floor === 2);
    expect(upperFloor.length).toBeGreaterThan(0);
    expect(impact.unreachable.map((node) => node.id).sort()).toEqual(
      upperFloor.map((node) => node.id).sort(),
    );
    expect(impact.unreachable.every((node) => node.floor === 2)).toBe(true);
    // Floor 1 is untouched, so there is nothing left to detour to.
    expect(impact.detours).toEqual([]);
  });

  it("leaves places that were already closed out of the impact", () => {
    const impact = analyzeOutage(cedarGrove, {
      closedEdgeIds: allElevatorEdgeIds,
      closedNodeIds: ["f2-211"],
    });

    // Room 211 had no step-free route before the outage either, so it is not
    // counted as lost because of it.
    expect(impact.unreachable.map((node) => node.id)).not.toContain("f2-211");
  });

  it("caps the detour list, keeping the worst ones", () => {
    const full = analyzeOutage(cedarGrove, { closedEdgeIds: elevatorAEdgeIds, maxDetours: 100 });
    const capped = analyzeOutage(cedarGrove, { closedEdgeIds: elevatorAEdgeIds, maxDetours: 1 });

    expect(full.detours.length).toBeGreaterThan(1);
    expect(capped.detours).toHaveLength(1);
    expect(capped.detours[0]).toEqual(full.detours[0]);
  });

  it("ignores a difference smaller than the detour threshold", () => {
    // Baseline 10, outage via the loop 12: a 2-unit difference is noise.
    const noise = analyzeOutage(twoPathSchool(6), { closedEdgeIds: ["direct"] });
    expect(noise.detours).toEqual([]);

    // Baseline 10, outage 16: a 6-unit difference is a real detour.
    const real = analyzeOutage(twoPathSchool(8), { closedEdgeIds: ["direct"] });
    expect(real.detours).toHaveLength(1);
    expect(real.detours[0].node.id).toBe("room");
    expect(real.detours[0].extra).toBeCloseTo(6, 6);
  });
});
