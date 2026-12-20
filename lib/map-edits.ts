import type { EdgeKind, FloorLevel, NodeKind, School, SchoolEdge, SchoolNode } from "./types";

export const SCHOOL_STORAGE_KEY = "stepfree.school.v1";

const nodeKinds: NodeKind[] = [
  "room",
  "hallway",
  "elevator",
  "stairs",
  "ramp",
  "entrance",
  "exit",
  "restroom",
];

const edgeKinds: EdgeKind[] = ["hallway", "door", "elevator", "stairs"];

export function isSchool(value: unknown): value is School {
  if (!value || typeof value !== "object") return false;
  const school = value as Record<string, unknown>;
  if (typeof school.id !== "string" || typeof school.name !== "string") return false;
  if (!Array.isArray(school.floors) || !Array.isArray(school.nodes) || !Array.isArray(school.edges)) {
    return false;
  }

  const floors = school.floors as Record<string, unknown>[];
  if (
    !floors.every(
      (floor) =>
        (floor.level === 1 || floor.level === 2) &&
        typeof floor.name === "string" &&
        typeof floor.plan === "string",
    )
  ) {
    return false;
  }

  const nodeIds = new Set<string>();
  for (const node of school.nodes as Record<string, unknown>[]) {
    if (typeof node.id !== "string" || nodeIds.has(node.id)) return false;
    nodeIds.add(node.id);
    if (node.floor !== 1 && node.floor !== 2) return false;
    if (!nodeKinds.includes(node.kind as NodeKind)) return false;
    if (typeof node.label !== "string") return false;
    if (typeof node.x !== "number" || typeof node.y !== "number") return false;
  }

  const edgeIds = new Set<string>();
  for (const edge of school.edges as Record<string, unknown>[]) {
    if (typeof edge.id !== "string" || edgeIds.has(edge.id)) return false;
    edgeIds.add(edge.id);
    if (typeof edge.from !== "string" || typeof edge.to !== "string") return false;
    if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to) || edge.from === edge.to) return false;
    if (typeof edge.accessible !== "boolean") return false;
    if (!edgeKinds.includes(edge.kind as EdgeKind)) return false;
    if (edge.distance !== undefined && typeof edge.distance !== "number") return false;
  }

  return true;
}

export function loadSchool(fallback: School): School {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(SCHOOL_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    return isSchool(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveSchool(school: School): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(SCHOOL_STORAGE_KEY, JSON.stringify(school));
    return true;
  } catch {
    return false;
  }
}

export function resetSchool(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SCHOOL_STORAGE_KEY);
  } catch {
    // Nothing to do if storage is blocked.
  }
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createPlace(input: {
  floor: FloorLevel;
  kind: NodeKind;
  label: string;
  x: number;
  y: number;
}): SchoolNode {
  return {
    id: createId("n"),
    floor: input.floor,
    kind: input.kind,
    label: input.label.trim() || "New place",
    x: Math.round(input.x),
    y: Math.round(input.y),
  };
}

export function addPlace(school: School, node: SchoolNode): School {
  return { ...school, nodes: [...school.nodes, node] };
}

export function movePlace(school: School, id: string, x: number, y: number): School {
  return {
    ...school,
    nodes: school.nodes.map((node) =>
      node.id === id ? { ...node, x: Math.round(x), y: Math.round(y) } : node,
    ),
  };
}

export function updatePlace(
  school: School,
  id: string,
  patch: Partial<Pick<SchoolNode, "label" | "kind">>,
): School {
  return {
    ...school,
    nodes: school.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)),
  };
}

export function removePlace(school: School, id: string): School {
  return {
    ...school,
    nodes: school.nodes.filter((node) => node.id !== id),
    edges: school.edges.filter((edge) => edge.from !== id && edge.to !== id),
  };
}

export function connectPlaces(
  school: School,
  aId: string,
  bId: string,
): { school: School; error?: string } {
  const a = school.nodes.find((node) => node.id === aId);
  const b = school.nodes.find((node) => node.id === bId);
  if (!a || !b) return { school, error: "Pick two existing places." };
  if (a.id === b.id) return { school, error: "Pick two different places." };

  const exists = school.edges.some(
    (edge) =>
      (edge.from === aId && edge.to === bId) || (edge.from === bId && edge.to === aId),
  );
  if (exists) return { school, error: "Those places are already connected." };

  let edge: SchoolEdge;
  if (a.floor !== b.floor) {
    if (a.kind === "elevator" && b.kind === "elevator") {
      edge = { id: createId("e"), from: aId, to: bId, accessible: true, kind: "elevator", distance: 40 };
    } else if (a.kind === "stairs" && b.kind === "stairs") {
      edge = { id: createId("e"), from: aId, to: bId, accessible: false, kind: "stairs", distance: 20 };
    } else {
      return {
        school,
        error: "Across floors, connect the elevator to the elevator or the stairs to the stairs.",
      };
    }
  } else {
    edge = { id: createId("e"), from: aId, to: bId, accessible: true, kind: "hallway" };
  }

  return { school: { ...school, edges: [...school.edges, edge] } };
}

export function removeConnection(school: School, edgeId: string): School {
  return { ...school, edges: school.edges.filter((edge) => edge.id !== edgeId) };
}

/** Sensible default start and destination for whatever school data is loaded. */
export function defaultRouteEnds(school: School): { fromId: string; toId: string } {
  const places = school.nodes.filter((node) => node.kind !== "hallway");
  const firstFloor = school.floors[0]?.level ?? 1;
  const from =
    places.find((place) => place.floor === firstFloor && place.kind === "room") ??
    places[0] ??
    school.nodes[0];
  if (!from) return { fromId: "", toId: "" };
  const to =
    places.find((place) => place.floor !== from.floor && place.kind === "room") ??
    places.find((place) => place.id !== from.id) ??
    from;
  return { fromId: from.id, toId: to.id };
}

/** Browser-only: download the edited school as JSON. */
export function downloadSchool(school: School): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([JSON.stringify(school, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "school.json";
  link.click();
  URL.revokeObjectURL(url);
}
