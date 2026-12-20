export type FloorLevel = 1 | 2;

export type NodeKind =
  | "room"
  | "hallway"
  | "elevator"
  | "stairs"
  | "ramp"
  | "entrance"
  | "exit"
  | "restroom";

export type EdgeKind = "hallway" | "door" | "elevator" | "stairs";

export interface SchoolNode {
  id: string;
  floor: FloorLevel;
  kind: NodeKind;
  label: string;
  x: number;
  y: number;
}

export interface SchoolEdge {
  id: string;
  from: string;
  to: string;
  /** False for stairs and any route that is not step-free. */
  accessible: boolean;
  kind: EdgeKind;
  /** Optional explicit length (map units) for cross-floor edges. */
  distance?: number;
}

export interface FloorInfo {
  level: FloorLevel;
  name: string;
  /** Public path to the floor plan SVG. */
  plan: string;
}

export interface School {
  id: string;
  name: string;
  floors: FloorInfo[];
  nodes: SchoolNode[];
  edges: SchoolEdge[];
}

export interface RouteStep {
  node: SchoolNode;
  text: string;
}

export interface RouteResult {
  path: SchoolNode[];
  steps: RouteStep[];
  /** Total length in map units. */
  distance: number;
  floors: FloorLevel[];
  usesElevator: boolean;
  usesStairs: boolean;
}

export interface RouteOptions {
  avoidStairs?: boolean;
  closedEdgeIds?: string[];
  closedNodeIds?: string[];
}

export type EditMode = "select" | "add" | "connect";
