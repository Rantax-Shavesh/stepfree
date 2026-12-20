"use client";

import { ArrowDownUp, TriangleAlert } from "lucide-react";
import type { RouteResult, School, SchoolNode } from "@/lib/types";

interface RoutePanelProps {
  school: School;
  places: SchoolNode[];
  fromId: string;
  toId: string;
  onFromChange: (id: string) => void;
  onToChange: (id: string) => void;
  onSwap: () => void;
  avoidStairs: boolean;
  onAvoidStairsChange: (value: boolean) => void;
  elevatorOut: boolean;
  onElevatorOutChange: (value: boolean) => void;
  route: RouteResult | null;
  onShowStairsRoute: () => void;
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
      </span>
      <span className="relative inline-flex shrink-0 items-center">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-route peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-route" />
        <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function RoutePanel({
  school,
  places,
  fromId,
  toId,
  onFromChange,
  onToChange,
  onSwap,
  avoidStairs,
  onAvoidStairsChange,
  elevatorOut,
  onElevatorOutChange,
  route,
  onShowStairsRoute,
}: RoutePanelProps) {
  const grouped = school.floors.map((floor) => ({
    floor,
    places: places
      .filter((place) => place.floor === floor.level)
      .sort((a, b) => a.label.localeCompare(b.label)),
  }));

  const selectClass =
    "w-full rounded-xl border border-line bg-card px-3 py-2.5 text-sm font-medium text-ink outline-none transition focus:border-route focus:ring-2 focus:ring-route/20";

  return (
    <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
      <h1 className="font-display text-lg font-semibold tracking-tight">Plan a step-free route</h1>
      <p className="mt-1 text-sm text-muted">
        Pick where you are and where you are going. Stairs are skipped by default.
      </p>

      <div className="mt-4 space-y-3">
        <div>
          <label htmlFor="from" className="mb-1.5 block text-xs font-medium text-muted">
            From
          </label>
          <select id="from" className={selectClass} value={fromId} onChange={(event) => onFromChange(event.target.value)}>
            {grouped.map(({ floor, places: floorPlaces }) => (
              <optgroup key={floor.level} label={floor.name}>
                {floorPlaces.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onSwap}
            aria-label="Swap start and destination"
            className="grid h-8 w-8 place-items-center rounded-full border border-line bg-paper text-muted transition hover:border-route hover:text-route"
          >
            <ArrowDownUp className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>

        <div>
          <label htmlFor="to" className="mb-1.5 block text-xs font-medium text-muted">
            To
          </label>
          <select id="to" className={selectClass} value={toId} onChange={(event) => onToChange(event.target.value)}>
            {grouped.map(({ floor, places: floorPlaces }) => (
              <optgroup key={floor.level} label={floor.name}>
                {floorPlaces.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-5 space-y-3 border-t border-line pt-4">
        <Toggle
          label="Step-free only"
          hint="Skip stairs and inaccessible paths"
          checked={avoidStairs}
          onChange={onAvoidStairsChange}
        />
        <Toggle
          label="Elevator A is out of service"
          hint="Try the route again with the elevator closed"
          checked={elevatorOut}
          onChange={onElevatorOutChange}
        />
      </div>

      <div className="mt-5 border-t border-line pt-4" aria-live="polite">
        {route ? (
          <>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-route/10 px-2.5 py-1 text-xs font-semibold text-route">
                {Math.round(route.distance / 10)} m
              </span>
              <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-medium text-muted">
                {route.floors.length} {route.floors.length === 1 ? "floor" : "floors"}
              </span>
              {route.usesElevator ? (
                <span className="rounded-full bg-lift/10 px-2.5 py-1 text-xs font-medium text-lift">
                  Elevator A
                </span>
              ) : null}
              {route.usesStairs ? (
                <span className="rounded-full bg-hazard/10 px-2.5 py-1 text-xs font-medium text-hazard">
                  Uses stairs
                </span>
              ) : null}
            </div>

            <ol className="mt-4 space-y-3">
              {route.steps.map((step, index) => (
                <li key={`${step.node.id}-${index}`} className="flex gap-3">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line bg-paper text-[11px] font-semibold text-muted">
                    {index + 1}
                  </span>
                  <p className="text-sm leading-6">{step.text}</p>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <div className="rounded-xl border border-hazard/30 bg-hazard/5 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-hazard">
              <TriangleAlert className="h-4 w-4" aria-hidden />
              No step-free route right now
            </p>
            <p className="mt-1 text-sm text-muted">
              Elevator A may be out of service. You can still see the shortest walking route.
            </p>
            <button
              type="button"
              onClick={onShowStairsRoute}
              className="mt-3 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-ink/90"
            >
              Show stairs route
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
