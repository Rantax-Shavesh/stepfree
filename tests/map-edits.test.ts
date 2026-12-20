import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addPlace,
  connectPlaces,
  createPlace,
  defaultRouteEnds,
  isSchool,
  loadSchool,
  movePlace,
  removeConnection,
  removePlace,
  resetSchool,
  saveSchool,
  updatePlace,
  SCHOOL_STORAGE_KEY,
} from "../lib/map-edits";
import { cedarGrove } from "../seed/school";

describe("isSchool", () => {
  it("accepts the seed school", () => {
    expect(isSchool(cedarGrove)).toBe(true);
  });

  it("accepts a JSON round-trip", () => {
    expect(isSchool(JSON.parse(JSON.stringify(cedarGrove)))).toBe(true);
  });

  it("rejects broken shapes", () => {
    expect(isSchool(null)).toBe(false);
    expect(isSchool({})).toBe(false);
    expect(isSchool({ ...cedarGrove, nodes: "nope" })).toBe(false);
    expect(
      isSchool({
        ...cedarGrove,
        edges: [{ id: "e-x", from: "missing", to: "f1-entrance", accessible: true, kind: "hallway" }],
      }),
    ).toBe(false);
    expect(
      isSchool({
        ...cedarGrove,
        nodes: [...cedarGrove.nodes, { ...cedarGrove.nodes[0] }],
      }),
    ).toBe(false);
  });
});

describe("place editing", () => {
  it("adds, moves, updates and removes a place", () => {
    const place = createPlace({ floor: 1, kind: "room", label: "  Art Room ", x: 10.4, y: 20.6 });
    expect(place.label).toBe("Art Room");
    expect(place.x).toBe(10);
    expect(place.y).toBe(21);

    const added = addPlace(cedarGrove, place);
    expect(added.nodes).toHaveLength(cedarGrove.nodes.length + 1);

    const moved = movePlace(added, place.id, 300, 400);
    expect(moved.nodes.find((node) => node.id === place.id)).toMatchObject({ x: 300, y: 400 });

    const renamed = updatePlace(moved, place.id, { label: "Studio", kind: "restroom" });
    expect(renamed.nodes.find((node) => node.id === place.id)).toMatchObject({
      label: "Studio",
      kind: "restroom",
    });

    const removed = removePlace(added, "f1-elevator");
    expect(removed.nodes.some((node) => node.id === "f1-elevator")).toBe(false);
    expect(removed.edges.some((edge) => edge.from === "f1-elevator" || edge.to === "f1-elevator")).toBe(
      false,
    );
  });
});

describe("connectPlaces", () => {
  it("connects two places on the same floor", () => {
    const place = createPlace({ floor: 1, kind: "room", label: "Art Room", x: 700, y: 620 });
    const withPlace = addPlace(cedarGrove, place);
    const { school, error } = connectPlaces(withPlace, place.id, "f1-hall-c");
    expect(error).toBeUndefined();
    expect(school.edges.some((edge) => edge.from === place.id || edge.to === place.id)).toBe(true);
  });

  it("refuses duplicates and self-connections", () => {
    expect(connectPlaces(cedarGrove, "f1-hall-a", "f1-hall-b").error).toMatch(/already/);
    expect(connectPlaces(cedarGrove, "f1-hall-a", "f1-hall-a").error).toMatch(/different/);
  });

  it("only connects floors through elevator or stairs", () => {
    const room = createPlace({ floor: 2, kind: "room", label: "Art Room", x: 700, y: 620 });
    const withPlace = addPlace(cedarGrove, room);
    const bad = connectPlaces(withPlace, room.id, "f1-hall-c");
    expect(bad.error).toMatch(/elevator/);

    const withoutElevator = removeConnection(withPlace, "e-elevator-1-2");
    const elevator = connectPlaces(withoutElevator, "f1-elevator", "f2-elevator");
    expect(elevator.error).toBeUndefined();
    expect(
      elevator.school.edges.find(
        (edge) =>
          (edge.from === "f1-elevator" && edge.to === "f2-elevator") ||
          (edge.from === "f2-elevator" && edge.to === "f1-elevator"),
      )?.kind,
    ).toBe("elevator");

    const withoutStairs = removeConnection(withPlace, "e-stairs-1-2");
    const stairs = connectPlaces(withoutStairs, "f1-stairs", "f2-stairs");
    expect(stairs.error).toBeUndefined();
    expect(
      stairs.school.edges.find(
        (edge) =>
          (edge.from === "f1-stairs" && edge.to === "f2-stairs") ||
          (edge.from === "f2-stairs" && edge.to === "f1-stairs"),
      )?.accessible,
    ).toBe(false);
  });
});

describe("removeConnection", () => {
  it("removes only the given edge", () => {
    const next = removeConnection(cedarGrove, "e-elevator-1-2");
    expect(next.edges.some((edge) => edge.id === "e-elevator-1-2")).toBe(false);
    expect(next.edges).toHaveLength(cedarGrove.edges.length - 1);
  });
});

function mockStorage() {
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  vi.stubGlobal("window", { localStorage });
  return { store };
}

describe("defaultRouteEnds", () => {
  it("returns empty ids for a school with no nodes", () => {
    expect(defaultRouteEnds({ ...cedarGrove, nodes: [], edges: [] })).toEqual({
      fromId: "",
      toId: "",
    });
  });

  it("picks a room on the first floor and a room on another floor", () => {
    const ends = defaultRouteEnds(cedarGrove);
    const from = cedarGrove.nodes.find((node) => node.id === ends.fromId);
    const to = cedarGrove.nodes.find((node) => node.id === ends.toId);
    expect(from?.floor).toBe(1);
    expect(to?.floor).toBe(2);
    expect(ends.fromId).not.toBe(ends.toId);
  });
});

describe("school storage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("round-trips, falls back and resets", () => {
    const { store } = mockStorage();
    const fallback = { ...cedarGrove, name: "Fallback School" };
    expect(loadSchool(fallback)).toEqual(fallback);
    expect(saveSchool(cedarGrove)).toBe(true);
    expect(loadSchool(fallback)).toEqual(cedarGrove);
    resetSchool();
    expect(store.has(SCHOOL_STORAGE_KEY)).toBe(false);
    expect(loadSchool(fallback)).toEqual(fallback);
  });

  it("ignores invalid stored data", () => {
    const { store } = mockStorage();
    store.set(SCHOOL_STORAGE_KEY, "{oops");
    expect(loadSchool(cedarGrove)).toEqual(cedarGrove);
    store.set(SCHOOL_STORAGE_KEY, JSON.stringify({ id: "x" }));
    expect(loadSchool(cedarGrove)).toEqual(cedarGrove);
  });

  it("reports failure when storage throws", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error("quota");
        },
      },
    });
    expect(saveSchool(cedarGrove)).toBe(false);
  });
});
