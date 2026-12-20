"use client";

import { Maximize2, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FloorLevel, NodeKind, RouteResult, School } from "@/lib/types";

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
}

export function SchoolMap({
  school,
  activeFloor,
  onFloorChange,
  route,
  fromId,
  toId,
  reportNodeIds,
}: SchoolMapProps) {
  const [view, setView] = useState<View>(FULL_VIEW);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ pointerId: number; inverse: DOMMatrix; last: DOMPoint } | null>(null);

  const floor = school.floors.find((item) => item.level === activeFloor) ?? school.floors[0];

  const nodesOnFloor = school.nodes.filter((node) => node.floor === activeFloor);
  const nodeById = new Map(school.nodes.map((node) => [node.id, node]));
  const edgesOnFloor = school.edges.filter((edge) => {
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    return from?.floor === activeFloor && to?.floor === activeFloor;
  });

  const routeNodes = route?.path.filter((node) => node.floor === activeFloor) ?? [];
  const routePoints = routeNodes.map((node) => `${node.x},${node.y}`).join(" ");
  const routeKey = route ? route.path.map((node) => node.id).join("-") : "none";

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

  function handlePointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const inverse = matrix.inverse();
    dragRef.current = {
      pointerId: event.pointerId,
      inverse,
      last: new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(drag.inverse);
    const dx = point.x - drag.last.x;
    const dy = point.y - drag.last.y;
    drag.last = point;
    setView((current) => ({ ...current, x: current.x - dx, y: current.y - dy }));
  }

  function handlePointerUp(event: React.PointerEvent<SVGSVGElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  }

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
          role="img"
          aria-label={`${floor.name} floor plan of ${school.name}`}
          className="block h-[420px] w-full cursor-grab touch-pan-y touch-pinch-zoom select-none active:cursor-grabbing sm:h-[520px] lg:h-[640px]"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <image href={floor.plan} x={0} y={0} width={1200} height={760} />

          {edgesOnFloor.map((edge) => {
            const from = nodeById.get(edge.from);
            const to = nodeById.get(edge.to);
            if (!from || !to) return null;
            const stairs = edge.kind === "stairs";
            return (
              <line
                key={edge.id}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={stairs ? "#A3AAA5" : "#C9D2CB"}
                strokeWidth={stairs ? 4 : 6}
                strokeLinecap="round"
                strokeDasharray={stairs ? "6 6" : undefined}
                opacity={0.55}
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
                stroke="#0B7A55"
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
            const labelAbove = node.kind === "stairs" || node.kind === "elevator";
            return (
              <g key={node.id}>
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
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isHallway ? 4 : 7.5}
                  fill={kindColor[node.kind]}
                  stroke={isHallway ? "none" : "#FFFFFF"}
                  strokeWidth={isHallway ? 0 : 2.5}
                />
                {!isHallway ? (
                  <text
                    x={node.x}
                    y={labelAbove ? node.y - 16 : node.y + 23}
                    textAnchor="middle"
                    fontSize={15}
                    fontWeight={500}
                    fill="#13251E"
                    stroke="#FFFFFF"
                    strokeWidth={4}
                    paintOrder="stroke"
                    strokeLinejoin="round"
                  >
                    {node.label}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>

        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-3 gap-y-1 rounded-xl border border-line bg-white/90 px-3 py-2 text-[11px] text-muted backdrop-blur">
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
            <span className="inline-block h-0.5 w-4 rounded-full bg-route" />
            Route
          </span>
        </div>
      </div>
    </section>
  );
}
