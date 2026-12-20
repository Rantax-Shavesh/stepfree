import { describe, expect, it } from "vitest";
import { findRoute } from "../lib/graph";
import { cedarGrove } from "../seed/school";

const elevatorEdgeIds = ["e-elevator-1-2"];

describe("findRoute", () => {
  it("routes between two rooms on the same floor", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f1-cafeteria");
    expect(route).not.toBeNull();
    expect(route!.path.at(0)?.id).toBe("f1-lab");
    expect(route!.path.at(-1)?.id).toBe("f1-cafeteria");
    expect(route!.usesElevator).toBe(false);
    expect(route!.usesStairs).toBe(false);
  });

  it("uses the elevator for cross-floor step-free routes", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", { avoidStairs: true });
    expect(route).not.toBeNull();
    expect(route!.usesElevator).toBe(true);
    expect(route!.usesStairs).toBe(false);
    expect(route!.floors).toEqual([1, 2]);
  });

  it("returns null when the elevator is closed and step-free is required", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", {
      avoidStairs: true,
      closedEdgeIds: elevatorEdgeIds,
    });
    expect(route).toBeNull();
  });

  it("falls back to the stairs when step-free is not required", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", {
      avoidStairs: false,
      closedEdgeIds: elevatorEdgeIds,
    });
    expect(route).not.toBeNull();
    expect(route!.usesStairs).toBe(true);
  });

  it("never routes through stairs when step-free is required", () => {
    const route = findRoute(cedarGrove, "f1-office", "f2-media", { avoidStairs: true });
    expect(route).not.toBeNull();
    expect(route!.path.some((node) => node.kind === "stairs")).toBe(false);
  });

  it("returns null for unknown places", () => {
    expect(findRoute(cedarGrove, "f1-lab", "nope")).toBeNull();
  });

  it("handles a start equal to the destination", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f1-lab");
    expect(route).not.toBeNull();
    expect(route!.distance).toBe(0);
    expect(route!.path).toHaveLength(1);
  });

  it("prefers the elevator over stairs when both cross floors", () => {
    const route = findRoute(cedarGrove, "f1-hall-b", "f2-elevator", { avoidStairs: false });
    expect(route).not.toBeNull();
    expect(route!.usesStairs).toBe(false);
    expect(route!.distance).toBeLessThan(250);
  });

  it("ignores reports on places the route does not need", () => {
    const route = findRoute(cedarGrove, "f1-entrance", "f1-gym", {
      closedNodeIds: ["f1-cafeteria"],
    });
    expect(route).not.toBeNull();
    expect(route!.path.some((node) => node.id === "f1-cafeteria")).toBe(false);
  });

  it("returns null when a reported place cuts the only path", () => {
    expect(
      findRoute(cedarGrove, "f1-entrance", "f1-gym", { closedNodeIds: ["f1-hall-b"] }),
    ).toBeNull();
  });

  it("returns null when the start is reported closed", () => {
    expect(
      findRoute(cedarGrove, "f1-lab", "f1-cafeteria", { closedNodeIds: ["f1-lab"] }),
    ).toBeNull();
  });

  it("returns null when the destination is reported closed", () => {
    expect(
      findRoute(cedarGrove, "f1-lab", "f1-cafeteria", { closedNodeIds: ["f1-cafeteria"] }),
    ).toBeNull();
  });

  it("describes elevator floor changes in the steps", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", { avoidStairs: true });
    expect(route).not.toBeNull();
    const texts = route!.steps.map((step) => step.text);
    expect(texts).toContain("Take Elevator A up to Floor 2");
    expect(texts.at(-1)).toBe("Arrive at Room 211");
  });

  it("matches an independent Dijkstra for every pair and option", () => {
    const ids = cedarGrove.nodes.map((node) => node.id);
    for (const from of ids) {
      for (const to of ids) {
        for (const avoidStairs of [true, false]) {
          for (const closedEdgeIds of [[], elevatorEdgeIds]) {
            const options = { avoidStairs, closedEdgeIds };
            const expected = dijkstraDistance(from, to, options);
            const route = findRoute(cedarGrove, from, to, options);
            if (expected === null) {
              expect(route, `${from} -> ${to}`).toBeNull();
            } else {
              expect(route, `${from} -> ${to}`).not.toBeNull();
              expect(route!.distance).toBeCloseTo(expected, 6);
            }
          }
        }
      }
    }
  });
});

/** Plain Dijkstra used to cross-check the A* implementation. */
function dijkstraDistance(
  fromId: string,
  toId: string,
  options: { avoidStairs: boolean; closedEdgeIds: string[] },
): number | null {
  const nodes = new Map(cedarGrove.nodes.map((node) => [node.id, node]));
  const distance = new Map<string, number>([[fromId, 0]]);
  const visited = new Set<string>();
  const queue = [fromId];

  while (queue.length > 0) {
    queue.sort((a, b) => (distance.get(a) ?? Infinity) - (distance.get(b) ?? Infinity));
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    if (current === toId) return distance.get(current) ?? null;

    for (const edge of cedarGrove.edges) {
      if (options.closedEdgeIds.includes(edge.id)) continue;
      if (options.avoidStairs && (!edge.accessible || edge.kind === "stairs")) continue;

      let neighbor: string | null = null;
      if (edge.from === current) neighbor = edge.to;
      else if (edge.to === current) neighbor = edge.from;
      if (!neighbor || visited.has(neighbor)) continue;

      const a = nodes.get(current)!;
      const b = nodes.get(neighbor)!;
      const weight =
        edge.distance ?? (a.floor !== b.floor ? 300 : Math.hypot(a.x - b.x, a.y - b.y));
      const candidate = (distance.get(current) ?? Infinity) + weight;
      if (candidate < (distance.get(neighbor) ?? Infinity)) {
        distance.set(neighbor, candidate);
        queue.push(neighbor);
      }
    }
  }

  return null;
}
