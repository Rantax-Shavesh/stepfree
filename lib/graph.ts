import type {
  FloorLevel,
  RouteOptions,
  RouteResult,
  RouteStep,
  School,
  SchoolEdge,
  SchoolNode,
} from "./types";

const FLOOR_PENALTY = 300;
/** Cheapest possible edge between two floors; the heuristic must never exceed it. */
const MIN_CROSS_FLOOR_COST = 20;

/** Small binary min-heap so routing stays dependency-free. */
class MinHeap<T> {
  private items: T[] = [];

  constructor(private readonly compare: (a: T, b: T) => number) {}

  get size(): number {
    return this.items.length;
  }

  push(value: T): void {
    this.items.push(value);
    this.bubbleUp(this.items.length - 1);
  }

  pop(): T | undefined {
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0 && last !== undefined) {
      this.items[0] = last;
      this.bubbleDown(0);
    }
    return top;
  }

  private bubbleUp(index: number): void {
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.compare(this.items[index], this.items[parent]) >= 0) break;
      [this.items[index], this.items[parent]] = [this.items[parent], this.items[index]];
      index = parent;
    }
  }

  private bubbleDown(index: number): void {
    const length = this.items.length;
    for (;;) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (left < length && this.compare(this.items[left], this.items[smallest]) < 0) smallest = left;
      if (right < length && this.compare(this.items[right], this.items[smallest]) < 0) smallest = right;
      if (smallest === index) break;
      [this.items[index], this.items[smallest]] = [this.items[smallest], this.items[index]];
      index = smallest;
    }
  }
}

function heuristic(a: SchoolNode, b: SchoolNode): number {
  // Admissible: a floor change costs at least MIN_CROSS_FLOOR_COST, and
  // horizontal distance is only counted when both nodes share a floor.
  const floorCost = Math.abs(a.floor - b.floor) * MIN_CROSS_FLOOR_COST;
  if (a.floor !== b.floor) return floorCost;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function edgeWeight(a: SchoolNode, b: SchoolNode, edge: SchoolEdge): number {
  if (edge.distance !== undefined) return edge.distance;
  if (a.floor !== b.floor) return FLOOR_PENALTY;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

interface PathArc {
  to: string;
  edge: SchoolEdge;
  weight: number;
}

function buildAdjacency(school: School, options: RouteOptions): Map<string, PathArc[]> {
  const nodes = new Map(school.nodes.map((node) => [node.id, node]));
  const closedEdges = new Set(options.closedEdgeIds ?? []);
  const closedNodes = new Set(options.closedNodeIds ?? []);
  const adjacency = new Map<string, PathArc[]>();

  for (const edge of school.edges) {
    if (closedEdges.has(edge.id)) continue;
    if (options.avoidStairs && (!edge.accessible || edge.kind === "stairs")) continue;

    const a = nodes.get(edge.from);
    const b = nodes.get(edge.to);
    if (!a || !b) continue;
    if (closedNodes.has(a.id) || closedNodes.has(b.id)) continue;

    const ab = adjacency.get(a.id) ?? [];
    ab.push({ to: b.id, edge, weight: edgeWeight(a, b, edge) });
    adjacency.set(a.id, ab);

    const ba = adjacency.get(b.id) ?? [];
    ba.push({ to: a.id, edge, weight: edgeWeight(a, b, edge) });
    adjacency.set(b.id, ba);
  }

  return adjacency;
}

function describeRoute(
  path: SchoolNode[],
  edges: SchoolEdge[],
  distance: number,
): RouteResult {
  const steps: RouteStep[] = [];
  const first = path[0];
  const last = path[path.length - 1];

  steps.push({ node: first, text: `Start at ${first.label}` });

  for (let i = 0; i < path.length - 1; i += 1) {
    const current = path[i];
    const next = path[i + 1];
    const isLast = next.id === last.id;

    if (next.floor !== current.floor) {
      const direction = next.floor > current.floor ? "up" : "down";
      steps.push({ node: next, text: `Take ${current.label} ${direction} to Floor ${next.floor}` });
    } else if (!isLast && next.kind === "elevator" && current.kind !== "elevator") {
      steps.push({ node: next, text: `Enter ${next.label}` });
    } else if (!isLast && next.kind === "ramp" && current.kind !== "ramp") {
      steps.push({ node: next, text: `Follow the ramp` });
    }

    if (isLast) {
      steps.push({ node: next, text: `Arrive at ${next.label}` });
    }
  }

  // Ensure the destination always closes the step list.
  if (steps[steps.length - 1]?.node.id !== last.id) {
    steps.push({ node: last, text: `Arrive at ${last.label}` });
  }

  const floors = Array.from(new Set(path.map((node) => node.floor))).sort(
    (a, b) => a - b,
  ) as FloorLevel[];
  // A route only uses an elevator or stairs when it rides a matching edge.
  // Merely starting or ending at an elevator/stairs node does not count.
  const usesElevator = edges.some((edge) => edge.kind === "elevator");
  const usesStairs = edges.some((edge) => edge.kind === "stairs");

  return { path, steps, distance, floors, usesElevator, usesStairs };
}

/**
 * A* route finder. Step-free by default: stairs and inaccessible edges are
 * skipped when `avoidStairs` is true.
 */
export function findRoute(
  school: School,
  fromId: string,
  toId: string,
  options: RouteOptions = { avoidStairs: true },
): RouteResult | null {
  const nodes = new Map(school.nodes.map((node) => [node.id, node]));
  const from = nodes.get(fromId);
  const to = nodes.get(toId);
  if (!from || !to) return null;

  if (from.id === to.id) {
    return {
      path: [from],
      steps: [{ node: from, text: `You are already at ${from.label}` }],
      distance: 0,
      floors: [from.floor],
      usesElevator: false,
      usesStairs: false,
    };
  }

  const adjacency = buildAdjacency(school, options);
  const gScore = new Map<string, number>([[from.id, 0]]);
  const cameFrom = new Map<string, { from: string; edge: SchoolEdge }>();
  const open = new MinHeap<{ id: string; f: number; g: number }>((a, b) => a.f - b.f);
  open.push({ id: from.id, f: heuristic(from, to), g: 0 });

  while (open.size > 0) {
    const current = open.pop();
    if (!current) continue;
    // Stale heap entry: a cheaper path to this node was already found.
    if (current.g > (gScore.get(current.id) ?? Infinity)) continue;

    if (current.id === to.id) {
      const path: SchoolNode[] = [];
      const traversedEdges: SchoolEdge[] = [];
      let cursor: string | undefined = to.id;
      while (cursor) {
        const node = nodes.get(cursor);
        if (!node) break;
        path.unshift(node);
        const previous = cameFrom.get(cursor);
        if (!previous) break;
        traversedEdges.unshift(previous.edge);
        cursor = previous.from;
      }
      return describeRoute(path, traversedEdges, gScore.get(to.id) ?? 0);
    }

    for (const arc of adjacency.get(current.id) ?? []) {
      const tentative = current.g + arc.weight;
      if (tentative >= (gScore.get(arc.to) ?? Infinity)) continue;
      cameFrom.set(arc.to, { from: current.id, edge: arc.edge });
      gScore.set(arc.to, tentative);
      open.push({ id: arc.to, f: tentative + heuristic(nodes.get(arc.to)!, to), g: tentative });
    }
  }

  return null;
}
