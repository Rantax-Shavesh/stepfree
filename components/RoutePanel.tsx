"use client";

import { ArrowDownUp, Check, Link2, Plus, TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import { reportKindLabels, type SchoolReport } from "@/lib/reports";
import type { RouteResult, School, SchoolNode } from "@/lib/types";

export interface QuickRoute {
  id: string;
  label: string;
  fromId: string;
  toId: string;
  avoidStairs: boolean;
  elevatorOut: boolean;
}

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
  quickRoutes: QuickRoute[];
  onApplyQuickRoute: (preset: QuickRoute) => void;
  reports: SchoolReport[];
  onOpenReport: () => void;
  onRemoveReport: (id: string) => void;
  storageBlocked: boolean;
  /** Label of the first elevator in the school; falls back to the school data, then "Elevator". */
  elevatorName?: string;
  /** Number of distinct elevators, used to keep the outage copy grammatical. */
  elevatorCount?: number;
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
  quickRoutes,
  onApplyQuickRoute,
  reports,
  onOpenReport,
  onRemoveReport,
  storageBlocked,
  elevatorName,
  elevatorCount,
}: RoutePanelProps) {
  const grouped = school.floors.map((floor) => ({
    floor,
    places: places
      .filter((place) => place.floor === floor.level)
      .sort((a, b) => a.label.localeCompare(b.label)),
  }));

  // Same floors can show the same elevator twice, so distinct labels count the elevators.
  const elevatorLabels = [
    ...new Set(
      school.nodes
        .filter((node) => node.kind === "elevator")
        .map((node) => node.label.trim())
        .filter(Boolean),
    ),
  ];
  const resolvedElevatorName = elevatorName ?? elevatorLabels[0] ?? "Elevator";
  const resolvedElevatorCount = elevatorCount ?? elevatorLabels.length;
  const elevatorIsPlural = resolvedElevatorCount > 1;
  const elevatorOutLabel = elevatorIsPlural
    ? "Elevators are out of service"
    : `${resolvedElevatorName} is out of service`;
  const elevatorOutHint = elevatorIsPlural
    ? "Try the route again with the elevators closed"
    : "Try the route again with the elevator closed";

  const placeLabel = new Map(places.map((place) => [place.id, place.label]));
  const endpointReport = reports.find((report) => report.nodeId === fromId || report.nodeId === toId);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [shareUrl, setShareUrl] = useState("");

  async function copyLink() {
    const url = window.location.href;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setShareUrl(url);
      setCopyState("failed");
    }
  }

  const selectClass =
    "w-full rounded-xl border border-line bg-card px-3 py-2.5 text-sm font-medium text-ink outline-none transition focus:border-route focus:ring-2 focus:ring-route/20";

  return (
    <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
      <h1 className="font-display text-lg font-semibold tracking-tight">Plan a step-free route</h1>
      <p className="mt-1 text-sm text-muted">
        Pick where you are and where you are going. Stairs are skipped by default.
      </p>

      {quickRoutes.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Quick routes">
          {quickRoutes.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyQuickRoute(preset)}
              className="rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-muted transition hover:border-route/40 hover:bg-route/5 hover:text-route"
            >
              {preset.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 space-y-3">
        <div>
          <label htmlFor="from" className="mb-1.5 block text-xs font-medium text-muted">
            From
          </label>
          <select id="from" className={selectClass} value={fromId} onChange={(event) => onFromChange(event.target.value)}>
            <option value="" disabled>
              Choose a place
            </option>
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
            <option value="" disabled>
              Choose a place
            </option>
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
          label={elevatorOutLabel}
          hint={elevatorOutHint}
          checked={elevatorOut}
          onChange={onElevatorOutChange}
        />
      </div>

      <div className="mt-5 border-t border-line pt-4">
        <p role="status" className="sr-only">
          {route
            ? `Route found: ${route.floors.length} ${route.floors.length === 1 ? "floor" : "floors"}, ${Math.round(route.distance / 10)} meters, ${route.steps.length} steps`
            : "No route found"}
        </p>
        {endpointReport ? (
          <div className="rounded-xl border border-hazard/30 bg-hazard/5 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-hazardText">
              <TriangleAlert className="h-4 w-4" aria-hidden />
              {placeLabel.get(endpointReport.nodeId) ?? "A place on this route"} is reported closed
            </p>
            <p className="mt-1 text-sm text-muted">
              Pick another start or destination, or remove the report below to reopen it.
            </p>
          </div>
        ) : route ? (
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
                  {elevatorIsPlural ? "Elevator" : resolvedElevatorName}
                </span>
              ) : null}
              {route.usesStairs ? (
                <span className="rounded-full bg-hazard/10 px-2.5 py-1 text-xs font-medium text-hazardText">
                  Uses stairs
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => void copyLink()}
                className="ml-auto flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink"
              >
                {copyState === "copied" ? (
                  <Check className="h-3 w-3" aria-hidden />
                ) : copyState === "failed" ? (
                  <TriangleAlert className="h-3 w-3 text-hazardText" aria-hidden />
                ) : (
                  <Link2 className="h-3 w-3" aria-hidden />
                )}
                {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy link"}
              </button>
              <span role="status" className="sr-only">
                {copyState === "copied"
                  ? "Route link copied to the clipboard"
                  : copyState === "failed"
                    ? "Copy failed. The link is shown below and can be selected manually."
                    : ""}
              </span>
            </div>

            {copyState === "failed" ? (
              <div className="mt-2 rounded-xl border border-hazard/30 bg-hazard/5 p-3">
                <p className="text-xs font-medium text-hazardText">
                  Copy failed - select the link below and copy it manually.
                </p>
                <input
                  readOnly
                  value={shareUrl}
                  aria-label="Route link"
                  onFocus={(event) => event.currentTarget.select()}
                  onClick={(event) => event.currentTarget.select()}
                  className="mt-1.5 w-full rounded-lg border border-line bg-card px-2 py-1.5 text-xs text-ink"
                />
              </div>
            ) : null}

            <ol className="mt-4 max-h-56 space-y-3 overflow-y-auto pr-1 lg:max-h-none lg:overflow-visible">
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
            <p className="flex items-center gap-2 text-sm font-semibold text-hazardText">
              <TriangleAlert className="h-4 w-4" aria-hidden />
              {avoidStairs ? "No step-free route right now" : "No route right now"}
            </p>
            <p className="mt-1 text-sm text-muted">
              {avoidStairs
                ? "A reported issue or an elevator outage may be blocking the only accessible path. You can still see the shortest walking route."
                : "A reported issue may be blocking every path to this place. Remove a report or pick another destination."}
            </p>
            {avoidStairs ? (
              <button
                type="button"
                onClick={onShowStairsRoute}
                className="mt-3 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-ink/90"
              >
                Show stairs route
              </button>
            ) : null}
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Reported issues</p>
            <p className="text-xs text-muted">
              {reports.length === 0
                ? "Nothing reported. All paths are open."
                : `${reports.length} active - these places are avoided in routes.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenReport}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Report
          </button>
        </div>

        {storageBlocked ? (
          <p className="mt-2 text-xs font-medium text-hazardText">
            Reports can't be saved in this browser - they will disappear when you reload.
          </p>
        ) : null}

        {reports.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {reports.map((report) => (
              <li
                key={report.id}
                className="flex items-start justify-between gap-2 rounded-xl bg-paper px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">
                    {reportKindLabels[report.kind]} - {placeLabel.get(report.nodeId) ?? report.nodeId}
                  </p>
                  {report.note ? <p className="truncate text-xs text-muted">{report.note}</p> : null}
                  {report.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={report.photo}
                      alt={`Photo attached to the ${placeLabel.get(report.nodeId) ?? report.nodeId} report`}
                      className="mt-1.5 h-10 w-14 rounded-md border border-line object-cover"
                    />
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveReport(report.id)}
                  aria-label={`Remove report for ${placeLabel.get(report.nodeId) ?? report.nodeId}`}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted transition hover:bg-card hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
