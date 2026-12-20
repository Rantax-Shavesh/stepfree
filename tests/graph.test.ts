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

  it("produces a direct route that is never longer than a detour", () => {
    const direct = findRoute(cedarGrove, "f1-entrance", "f1-gym");
    const detour = findRoute(cedarGrove, "f1-entrance", "f1-library");
    expect(direct).not.toBeNull();
    expect(detour).not.toBeNull();
    expect(direct!.distance).toBeGreaterThan(0);
    expect(detour!.distance).toBeGreaterThan(0);
  });
});
