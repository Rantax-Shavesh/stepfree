import { TriangleAlert } from "lucide-react";
import { useMemo } from "react";
import { analyzeOutage } from "@/lib/reachability";
import type { School } from "@/lib/types";

interface OutageImpactProps {
  school: School;
  /** Labels of the elevators currently out of service. */
  elevatorLabels: string[];
  /** Cross-floor edge ids closed by those outages. */
  closedEdgeIds: string[];
  /** Places reported closed; kept out of both the baseline and the outage run. */
  reportedNodeIds?: string[];
}

/** At or above this extra distance (40 m in map units) a detour is called out. */
const LONG_DETOUR = 400;
/** Detours kept for counting; the card itself lists only a few. */
const MAX_DETOURS = 100;
/** Rows of affected places shown before "and N more". */
const MAX_ROWS = 4;

function plural(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

function joinLabels(labels: string[]): string {
  if (labels.length <= 1) return labels[0] ?? "";
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}

/**
 * "What breaks when this elevator dies": a compact card under the outage
 * toggles with the count of places that lose their step-free route and the
 * worst detours that remain. Calm by design - it informs, it does not alarm.
 */
export function OutageImpact({
  school,
  elevatorLabels,
  closedEdgeIds,
  reportedNodeIds = [],
}: OutageImpactProps) {
  const impact = useMemo(
    () =>
      analyzeOutage(school, {
        closedEdgeIds,
        closedNodeIds: reportedNodeIds,
        maxDetours: MAX_DETOURS,
      }),
    [school, closedEdgeIds, reportedNodeIds],
  );

  if (elevatorLabels.length === 0) return null;

  const unreachableCount = impact.unreachable.length;
  const detourCount = impact.detours.length;
  const longDetours = impact.detours.filter((detour) => detour.extra >= LONG_DETOUR).length;

  const summaryParts: string[] = [];
  if (unreachableCount > 0) summaryParts.push(`${plural(unreachableCount, "place")} unreachable`);
  if (longDetours > 0) summaryParts.push(`${plural(longDetours, "place")} +40 m or more`);
  else if (detourCount > 0) summaryParts.push(`${plural(detourCount, "place")} with a longer route`);
  const summary = summaryParts.length > 0 ? summaryParts.join(", ") : "No place loses step-free access.";

  const shownUnreachable = impact.unreachable.slice(0, Math.min(2, MAX_ROWS));
  const shownDetours = impact.detours.slice(0, MAX_ROWS - shownUnreachable.length);
  const hidden = unreachableCount + detourCount - shownUnreachable.length - shownDetours.length;

  return (
    <div className="rounded-xl border border-line bg-paper p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
        <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-hazardText" aria-hidden />
        {joinLabels(elevatorLabels)} out
      </p>
      <p role="status" className="mt-1 text-xs text-muted">
        {summary}
      </p>
      {shownUnreachable.length + shownDetours.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {shownUnreachable.map((node) => (
            <li key={node.id} className="flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate">{node.label}</span>
              <span className="shrink-0 font-medium text-hazardText">no step-free route</span>
            </li>
          ))}
          {shownDetours.map(({ node, extra }) => (
            <li key={node.id} className="flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate">{node.label}</span>
              <span className="shrink-0 font-medium text-muted">+{Math.round(extra / 10)} m</span>
            </li>
          ))}
        </ul>
      ) : null}
      {hidden > 0 ? <p className="mt-1 text-[11px] text-muted">and {hidden} more</p> : null}
      <p className="mt-2 text-[11px] leading-4 text-muted">Based on the current map and reports.</p>
    </div>
  );
}
