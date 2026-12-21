"use client";

import { Maximize2, Minus, Pencil, Plus, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BASE_PATH } from "../lib/base-path";
import type { EditMode, FloorLevel, NodeKind, RouteResult, School, SchoolNode } from "@/lib/types";

const FULL_VIEW = { x: 0, y: 0, w: 1200, h: 760 };
const MIN_W = 320;
const MAX_W = 1300;

type View = typeof FULL_VIEW;

const kindColor: Record<NodeKind, string> = {
  room: "#13251E",
  hallway: "#A8B3AB",
  elevator: "#5B4B8A",
  stairs: "#8A918C",
  ramp: "#2E7DA6",
  entrance: "#0B7A55",
  exit: "#0B7A55",
  restroom: "#7A6A4F",
};

const legend: { kind: NodeKind; label: string }[] = [
  { kind: "room", label: "Room" },
  { kind: "elevator", label: "Elevator" },
  { kind: "stairs", label: "Stairs" },
  { kind: "ramp", label: "Ramp" },
  { kind: "entrance", label: "Entrance" },
  { kind: "restroom", label: "Restroom" },
  { kind: "exit", label: "Exit" },
];

interface SchoolMapProps {
  school: School;
  activeFloor: FloorLevel;
  onFloorChange: (floor: FloorLevel) => void;
  route: RouteResult | null;
  fromId: string;
  toId: string;
  reportNodeIds: string[];
  /** Node ids of the elevators that are out of service. */
  closedElevatorIds?: string[];
  editing?: boolean;
  editMode?: EditMode;
  selectedNodeId?: string | null;
  connectFromId?: string | null;
  onToggleEdit?: () => void;
  onMapClick?: (point: { x: number; y: number }) => void;
  onNodeClick?: (nodeId: string) => void;
  onNodeMove?: (nodeId: string, point: { x: number; y: number }) => void;
  onBackgroundClick?: () => void;
}

export function SchoolMap({
  school,
  activeFloor,
  onFloorChange,
  route,
  fromId,
  toId,
  reportNodeIds,
  closedElevatorIds = [],
  editing = false,
  editMode = "select",
  selectedNodeId = null,
  connectFromId = null,
  onToggleEdit,
  onMapClick,
  onNodeClick,
  onNodeMove,
  onBackgroundClick,
}: SchoolMapProps) {
  const [view, setView] = useState<View>(FULL_VIEW);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    inverse: DOMMatrix;
    last: DOMPoint;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const nodeDragRef = useRef<{
    nodeId: string;
    inverse: DOMMatrix;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const floor = school.floors.find((item) => item.level === activeFloor) ?? school.floors[0];

  const nodesOnFloor = school.nodes.filter((node) => node.floor === activeFloor);
  const nodeById = new Map(school.nodes.map((node) => [node.id, node]));
  const closedElevatorIdSet = new Set(closedElevatorIds);
  const elevatorsClosed = closedElevatorIdSet.size > 0;
  const edgesOnFloor = school.edges.filter((edge) => {
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    return from?.floor === activeFloor && to?.floor === activeFloor;
  });

  const routeNodes = route?.path.filter((node) => node.floor === activeFloor) ?? [];
  const routePoints = routeNodes.map((node) => `${node.x},${node.y}`).join(" ");
  const routeKey = route ? route.path.map((node) => node.id).join("-") : "none";
  const routeStroke = route?.usesStairs ? "#C4531D" : "#0B7A55";

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    setView((current) => {
      const nextW = Math.min(MAX_W, Math.max(MIN_W, current.w * factor));
      const scale = nextW / current.w;
      const nextH = current.h * scale;
      const px = cx ?? current.x + current.w / 2;
      const py = cy ?? current.y + current.h / 2;
      return {
        x: px - (px - current.x) * scale,
        y: py - (py - current.y) * scale,
        w: nextW,
        h: nextH,
      };
    });
  }, []);

  // Wheel zoom needs a non-passive listener to be able to preventDefault.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const cursor = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      const factor = event.deltaY > 0 ? 1.12 : 0.89;

      setView((current) => {
        const nextW = Math.min(MAX_W, Math.max(MIN_W, current.w * factor));
        const scale = nextW / current.w;
        const nextH = current.h * scale;
        return {
          x: cursor.x - (cursor.x - current.x) * scale,
          y: cursor.y - (cursor.y - current.y) * scale,
          w: nextW,
          h: nextH,
        };
      });
    };

    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  // On phones the full plan is too small to read, so frame the route when it changes.
  // Desktop keeps the full view.
  const lastFitKey = useRef<string | null>(null);
  useEffect(() => {
    if (!route || route.path.length === 0) return;
    const svg = svgRef.current;
    if (!svg || !window.matchMedia("(max-width: 1023px)").matches) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const nodes = route.path.filter((node) => node.floor === activeFloor);
    if (nodes.length === 0) return;
    const key = `${routeKey}-${activeFloor}`;
    if (lastFitKey.current === key) return;
    lastFitKey.current = key;

    const minX = Math.min(...nodes.map((node) => node.x));
    const maxX = Math.max(...nodes.map((node) => node.x));
    const minY = Math.min(...nodes.map((node) => node.y));
    const maxY = Math.max(...nodes.map((node) => node.y));
    const pad = 70;
    let w = Math.max(maxX - minX + pad * 2, MIN_W);
    let h = Math.max(maxY - minY + pad * 2, 200);
    const aspect = rect.width / rect.height;
    if (w / h < aspect) w = h * aspect;
    else h = w / aspect;
    if (w > MAX_W) {
      const scale = MAX_W / w;
      w *= scale;
      h *= scale;
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setView({ x: cx - w / 2, y: cy - h / 2, w, h });
  }, [route, routeKey, activeFloor]);

  function handlePointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const inverse = matrix.inverse();
    dragRef.current = {
      pointerId: event.pointerId,
      inverse,
      last: new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse),
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleNodePointerDown(event: React.PointerEvent<SVGGElement>, nodeId: string) {
    if (!editing || editMode === "add") return;
    event.stopPropagation();
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return;
    nodeDragRef.current = {
      nodeId,
      inverse: matrix.inverse(),
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    svg.setPointerCapture(event.pointerId);
  }

  function handleNodeKeyDown(event: React.KeyboardEvent<SVGGElement>, node: SchoolNode) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onNodeClick?.(node.id);
      return;
    }
    const step = 8;
    const moves: Record<string, { x: number; y: number }> = {
      ArrowUp: { x: node.x, y: node.y - step },
      ArrowDown: { x: node.x, y: node.y + step },
      ArrowLeft: { x: node.x - step, y: node.y },
      ArrowRight: { x: node.x + step, y: node.y },
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      onNodeMove?.(node.id, move);
    }
  }

  function handlePointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const nodeDrag = nodeDragRef.current;
    if (nodeDrag) {
      if (Math.hypot(event.clientX - nodeDrag.startX, event.clientY - nodeDrag.startY) > 4) {
        nodeDrag.moved = true;
      }
      if (nodeDrag.moved) {
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(nodeDrag.inverse);
        onNodeMove?.(nodeDrag.nodeId, { x: point.x, y: point.y });
      }
      return;
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 4) {
      drag.moved = true;
    }
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(drag.inverse);
    const dx = point.x - drag.last.x;
    const dy = point.y - drag.last.y;
    drag.last = point;
    setView((current) => ({ ...current, x: current.x - dx, y: current.y - dy }));
  }

  function handlePointerUp(event: React.PointerEvent<SVGSVGElement>) {
    const nodeDrag = nodeDragRef.current;
    if (nodeDrag) {
      nodeDragRef.current = null;
      if (!nodeDrag.moved) onNodeClick?.(nodeDrag.nodeId);
      return;
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (drag.moved || !editing) return;
    if (editMode === "add") {
      const matrix = event.currentTarget.getScreenCTM();
      if (matrix) {
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
        onMapClick?.({ x: point.x, y: point.y });
      }
    } else if (editMode === "select") {
      onBackgroundClick?.();
    }
  }

  // Shared between the desktop overlay and the static row shown under the map on phones.
  const legendContent = (
    <>
      {legend.map((item) => (
        <span key={item.kind} className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: kindColor[item.kind] }}
          />
          {item.label}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-dashed border-hazard" />
        Reported
      </span>
      <span className="flex items-center gap-1.5">
        <span
          className="inline-block h-0.5 w-4 rounded-full"
          style={{ backgroundColor: routeStroke }}
        />
        {route?.usesStairs ? "Stairs route" : "Route"}
      </span>
      {elevatorsClosed ? (
        <span className="flex items-center gap-1.5">
          <svg viewBox="0 0 12 12" className="h-3 w-3 text-hazard" aria-hidden>
            <circle
              cx="6"
              cy="6"
              r="5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="2 1.5"
            />
            <path
              d="M3.5 3.5l5 5M8.5 3.5l-5 5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          Elevator closed
        </span>
      ) : null}
    </>
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-card shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex gap-1.5">
          {school.floors.map((item) => {
            const active = item.level === activeFloor;
            const onRoute = route?.floors.includes(item.level) ?? false;
            return (
              <button
                key={item.level}
                type="button"
                onClick={() => onFloorChange(item.level)}
                aria-pressed={active}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-ink text-paper"
                    : "border border-line bg-card text-muted hover:border-ink/30 hover:text-ink"
                }`}
              >
                {item.name}
                {onRoute ? (
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${active ? "bg-paper" : "bg-route"}`}
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {elevatorsClosed ? (
            <span className="mr-1 flex items-center gap-1 rounded-full border border-hazard/40 bg-hazard/10 px-2.5 py-1 text-[11px] font-semibold text-hazardText">
              <TriangleAlert className="h-3 w-3" aria-hidden />
              Elevator closed
            </span>
          ) : null}
          {onToggleEdit ? (
            <button
              type="button"
              onClick={onToggleEdit}
              aria-pressed={editing}
              aria-label={editing ? "Finish editing the map" : "Edit the map"}
              className={`mr-1 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                editing
                  ? "border-ink bg-ink text-paper"
                  : "border-line text-muted hover:border-ink/30 hover:text-ink"
              }`}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">{editing ? "Done" : "Edit map"}</span>
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => zoomAt(1.2)}
            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted transition hover:border-ink/30 hover:text-ink"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => zoomAt(0.8)}
            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted transition hover:border-ink/30 hover:text-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Reset view"
            onClick={() => setView(FULL_VIEW)}
            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted transition hover:border-ink/30 hover:text-ink"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      </div>

      <div className="relative bg-white">
        <svg
          ref={svgRef}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          role={editing ? "group" : "img"}
          aria-label={`${floor.name} floor plan of ${school.name}`}
          className={`block w-full select-none h-[56dvh] min-h-[360px] sm:h-[520px] lg:h-[640px] ${
            editing ? "touch-none" : "touch-pan-y touch-pinch-zoom"
          } ${
            editing && editMode === "add"
              ? "cursor-crosshair"
              : "cursor-grab active:cursor-grabbing"
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <image href={`${BASE_PATH}${floor.plan}`} x={0} y={0} width={1200} height={760} />

          {edgesOnFloor.map((edge) => {
            const from = nodeById.get(edge.from);
            const to = nodeById.get(edge.to);
            if (!from || !to) return null;
            const stairs = edge.kind === "stairs";
            // Only the elevator's own cross-floor edge is a hazard. The hallway
            // into the lobby stays walkable even when the elevator is out.
            const cut =
              edge.kind === "elevator" &&
              ((from.kind === "elevator" && closedElevatorIdSet.has(from.id)) ||
                (to.kind === "elevator" && closedElevatorIdSet.has(to.id)));
            return (
              <line
                key={edge.id}
                data-edge-id={edge.id}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={cut ? "#C4531D" : stairs ? "#A3AAA5" : "#C9D2CB"}
                strokeWidth={cut ? 5 : stairs ? 4 : 6}
                strokeLinecap="round"
                strokeDasharray={cut ? "8 5" : stairs ? "6 6" : undefined}
                opacity={cut ? 0.9 : 0.55}
              />
            );
          })}

          {routePoints ? (
            <>
              <polyline
                points={routePoints}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={14}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.9}
              />
              <polyline
                key={routeKey}
                points={routePoints}
                fill="none"
                stroke={routeStroke}
                strokeWidth={7}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="route-line"
              />
            </>
          ) : null}

          {nodesOnFloor.map((node) => {
            const isHallway = node.kind === "hallway";
            const isFrom = node.id === fromId;
            const isTo = node.id === toId;
            const reported = reportNodeIds.includes(node.id);
            const elevatorClosed = node.kind === "elevator" && closedElevatorIdSet.has(node.id);
            const labelAbove = node.kind === "stairs" || node.kind === "elevator";
            return (
              <g
                key={node.id}
                data-node-id={node.id}
                role={editing ? "button" : undefined}
                tabIndex={editing ? 0 : undefined}
                aria-label={editing ? `${node.label}, floor ${node.floor}` : undefined}
                onPointerDown={(event) => handleNodePointerDown(event, node.id)}
                onKeyDown={editing ? (event) => handleNodeKeyDown(event, node) : undefined}
                style={{ cursor: editing ? "pointer" : undefined }}
              >
                {editing && selectedNodeId === node.id ? (
                  <circle cx={node.x} cy={node.y} r={17} fill="none" stroke="#0B7A55" strokeWidth={2.5} />
                ) : null}
                {editing && connectFromId === node.id ? (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={17}
                    fill="none"
                    stroke="#5B4B8A"
                    strokeWidth={2.5}
                    strokeDasharray="4 3"
                  />
                ) : null}
                {isFrom || isTo ? (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={15}
                    fill="none"
                    stroke={isFrom ? "#0B7A55" : "#13251E"}
                    strokeWidth={2}
                    strokeDasharray={isFrom ? "4 3" : undefined}
                    opacity={0.85}
                  />
                ) : null}
                {reported ? (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={14}
                    fill="#C4531D"
                    fillOpacity={0.12}
                    stroke="#C4531D"
                    strokeWidth={2}
                    strokeDasharray="3 2"
                  />
                ) : null}
                {editing ? (
                  <>
                    {/* Larger transparent hit area on phones; same target as before from sm up. */}
                    <circle cx={node.x} cy={node.y} r={34} fill="transparent" className="sm:hidden" />
                    <circle cx={node.x} cy={node.y} r={16} fill="transparent" className="hidden sm:block" />
                  </>
                ) : null}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isHallway ? 4 : 7.5}
                  fill={kindColor[node.kind]}
                  stroke={isHallway ? "none" : "#FFFFFF"}
                  strokeWidth={isHallway ? 0 : 2.5}
                />
                {elevatorClosed ? (
                  <g className="elevator-closed" aria-hidden>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={14}
                      fill="#C4531D"
                      fillOpacity={0.08}
                      stroke="#C4531D"
                      strokeWidth={2.5}
                      strokeDasharray="4 2.5"
                    />
                    <path
                      d={`M${node.x - 5.5} ${node.y - 5.5}L${node.x + 5.5} ${node.y + 5.5}M${node.x + 5.5} ${node.y - 5.5}L${node.x - 5.5} ${node.y + 5.5}`}
                      stroke="#FFFFFF"
                      strokeWidth={5}
                      strokeLinecap="round"
                    />
                    <path
                      d={`M${node.x - 5.5} ${node.y - 5.5}L${node.x + 5.5} ${node.y + 5.5}M${node.x + 5.5} ${node.y - 5.5}L${node.x - 5.5} ${node.y + 5.5}`}
                      stroke="#C4531D"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                    />
                  </g>
                ) : null}
                {!isHallway ? (
                  <text
                    x={node.x}
                    y={labelAbove ? node.y - 16 : node.y + 23}
                    textAnchor="middle"
                    fontWeight={500}
                    fill="#13251E"
                    stroke="#FFFFFF"
                    strokeWidth={4}
                    paintOrder="stroke"
                    strokeLinejoin="round"
                    className="text-[19px] sm:text-[15px]"
                  >
                    {node.label}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>

        {editing ? (
          <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-ink/85 px-3 py-1.5 text-[11px] font-medium text-paper backdrop-blur">
            {editMode === "add"
              ? "Click anywhere on the plan to add a place"
              : editMode === "connect"
                ? connectFromId
                  ? "Now click the second place"
                  : "Click two places to connect them"
                : "Click a place to edit it, drag to move it"}
          </div>
        ) : null}

        {/* Desktop keeps the legend as an overlay; phones get it below the plan so it never covers the floor. */}
        <div className="pointer-events-none absolute bottom-3 left-3 hidden flex-wrap gap-x-3 gap-y-1 rounded-xl border border-line bg-white/90 px-3 py-2 text-[11px] text-muted backdrop-blur lg:flex">
          {legendContent}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-line bg-card px-4 py-2 text-[11px] text-muted lg:hidden">
        {legendContent}
      </div>
    </section>
  );
}
