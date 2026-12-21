import { describe, expect, it } from "vitest";
import { findRoute } from "../lib/graph";
import { cedarGrove } from "../seed/school";

const elevatorAEdgeIds = ["e-elevator-1-2"];
const elevatorBEdgeIds = ["e-elevator-b-1-2"];
const allElevatorEdgeIds = [...elevatorAEdgeIds, ...elevatorBEdgeIds];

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

  it("still crosses floors through Elevator B when Elevator A is out", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", {
      avoidStairs: true,
      closedEdgeIds: elevatorAEdgeIds,
    });
    expect(route).not.toBeNull();
    expect(route!.usesElevator).toBe(true);
    expect(route!.usesStairs).toBe(false);
    expect(route!.floors).toEqual([1, 2]);
    expect(route!.path.some((node) => node.id === "f1-elevator-b")).toBe(true);
    expect(route!.steps.map((step) => step.text)).toContain("Take Elevator B up to Floor 2");
  });

  it("still crosses floors through Elevator A when Elevator B is out", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", {
      avoidStairs: true,
      closedEdgeIds: elevatorBEdgeIds,
    });
    expect(route).not.toBeNull();
    expect(route!.usesElevator).toBe(true);
    expect(route!.path.some((node) => node.id === "f1-elevator")).toBe(true);
    expect(route!.steps.map((step) => step.text)).toContain("Take Elevator A up to Floor 2");
  });

  it("returns null when every elevator is closed and step-free is required", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", {
      avoidStairs: true,
      closedEdgeIds: allElevatorEdgeIds,
    });
    expect(route).toBeNull();
  });

  it("falls back to the stairs when every elevator is closed and step-free is not required", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", {
      avoidStairs: false,
      closedEdgeIds: allElevatorEdgeIds,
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
    const usedElevator = route!.path.find((node) => node.kind === "elevator");
    expect(usedElevator).toBeDefined();
    expect(texts).toContain(`Take ${usedElevator!.label} up to Floor 2`);
    expect(texts).toContain(`Enter ${usedElevator!.label}`);
    expect(texts.at(-1)).toBe("Arrive at Room 211");
  });

  it("does not flag elevator use when the route only starts at an elevator", () => {
    const route = findRoute(cedarGrove, "f1-elevator", "f1-lab", { avoidStairs: true });
    expect(route).not.toBeNull();
    expect(route!.path.at(0)?.id).toBe("f1-elevator");
    expect(route!.usesElevator).toBe(false);
    expect(route!.usesStairs).toBe(false);
  });

  it("does not flag stair use when the route only starts at the stairs", () => {
    const route = findRoute(cedarGrove, "f1-stairs", "f1-lab", { avoidStairs: true });
    expect(route).not.toBeNull();
    expect(route!.path.at(0)?.id).toBe("f1-stairs");
    expect(route!.usesStairs).toBe(false);
    expect(route!.usesElevator).toBe(false);
  });

  it(
    "matches an independent Dijkstra for every pair and option",
    () => {
      const ids = cedarGrove.nodes.map((node) => node.id);
      const optionSets = [true, false].flatMap((avoidStairs) =>
        [[], elevatorAEdgeIds, elevatorBEdgeIds, allElevatorEdgeIds].map((closedEdgeIds) => ({
          avoidStairs,
          closedEdgeIds,
        })),
      );

      for (const from of ids) {
        for (const options of optionSets) {
          // One Dijkstra per (start, option set) fills distances to every
          // target, so each pair check below is O(1) instead of a full search.
          const expected = dijkstraDistances(from, options);
          for (const to of ids) {
            const expectedDistance = expected.get(to);
            const route = findRoute(cedarGrove, from, to, options);
            const label = `${from} -> ${to} (avoidStairs: ${options.avoidStairs}, closed: [${options.closedEdgeIds.join(", ")}])`;
            if (expectedDistance === undefined) {
              expect(route, label).toBeNull();
            } else {
              expect(route, label).not.toBeNull();
              expect(route!.distance, label).toBeCloseTo(expectedDistance, 6);
            }
          }
        }
      }
    },
    30_000,
  );
});

/** Plain Dijkstra used to cross-check the A* implementation. Fills the
 * shortest distance from `fromId` to every reachable node. */
function dijkstraDistances(
  fromId: string,
  options: { avoidStairs: boolean; closedEdgeIds: string[] },
): Map<string, number> {
  const nodes = new Map(cedarGrove.nodes.map((node) => [node.id, node]));
  const closedEdges = new Set(options.closedEdgeIds);
  const distance = new Map<string, number>([[fromId, 0]]);
  const visited = new Set<string>();
  const queue = [fromId];

  while (queue.length > 0) {
    queue.sort((a, b) => (distance.get(a) ?? Infinity) - (distance.get(b) ?? Infinity));
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);

    for (const edge of cedarGrove.edges) {
      if (closedEdges.has(edge.id)) continue;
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

  return distance;
}
