import { findRoute } from "./graph";
import type { School, SchoolNode } from "./types";

/** Options for analyzeOutage. The defaults analyze step-free reachability with no outage. */
export interface OutageAnalysisOptions {
  /** Elevator (cross-floor) edge ids that are out of service. */
  closedEdgeIds?: string[];
  /** Places that are already closed for another reason, such as an issue report. */
  closedNodeIds?: string[];
  /** Allow stairs in the comparison (default false: step-free reachability). */
  avoidStairs?: boolean;
  /** Keep at most this many detours, worst first (default 5). */
  maxDetours?: number;
}

export interface OutageDetour {
  node: SchoolNode;
  /** Extra distance in map units over the no-outage baseline. */
  extra: number;
}

export interface OutageAnalysis {
  /** Places that had a step-free route before the outage and have none during it. */
  unreachable: SchoolNode[];
  /** Places that are still reachable but further away, worst first. */
  detours: OutageDetour[];
  /** Every pickable place (a node that is not a hallway) that was considered. */
  totalPlaces: number;
}

/** A difference under this many map units is rounding noise, not a detour. */
export const MIN_DETOUR_DISTANCE = 5;

/** The main accessible entrance: the entrance on floor 1, else any entrance. */
export function mainEntrance(school: School): SchoolNode | undefined {
  return (
    school.nodes.find((node) => node.floor === 1 && node.kind === "entrance") ??
    school.nodes.find((node) => node.kind === "entrance")
  );
}

/**
 * Measures what an elevator outage actually costs: for every pickable place,
 * the step-free distance from the main entrance with the given edges closed
 * against the same distance without the outage. Places that were already
 * unreachable (for example because of an issue report) are left out of both
 * lists: the outage did not cause them.
 */
export function analyzeOutage(
  school: School,
  options: OutageAnalysisOptions = {},
): OutageAnalysis {
  const places = school.nodes.filter((node) => node.kind !== "hallway");
  const analysis: OutageAnalysis = { unreachable: [], detours: [], totalPlaces: places.length };
  const start = mainEntrance(school);
  if (!start) return analysis;

  const avoidStairs = options.avoidStairs ?? true;
  const closedNodeIds = options.closedNodeIds ?? [];
  const baseline = { avoidStairs, closedNodeIds };
  const outage = { ...baseline, closedEdgeIds: options.closedEdgeIds ?? [] };

  for (const place of places) {
    if (place.id === start.id) continue;

    const before = findRoute(school, start.id, place.id, baseline);
    if (!before) continue;

    const during = findRoute(school, start.id, place.id, outage);
    if (!during) {
      analysis.unreachable.push(place);
      continue;
    }

    const extra = during.distance - before.distance;
    if (extra >= MIN_DETOUR_DISTANCE) analysis.detours.push({ node: place, extra });
  }

  analysis.unreachable.sort((a, b) => a.floor - b.floor || a.label.localeCompare(b.label));
  analysis.detours.sort((a, b) => b.extra - a.extra || a.node.label.localeCompare(b.node.label));
  analysis.detours = analysis.detours.slice(0, options.maxDetours ?? 5);

  return analysis;
}
