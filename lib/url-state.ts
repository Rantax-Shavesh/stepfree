export interface RouteParams {
  from?: string;
  to?: string;
  /** False when the user allowed stairs. */
  stairs?: boolean;
  /** Legacy flag: every elevator is out (elevatorOut=1). Old share links still use it. */
  elevatorOut?: boolean;
  /**
   * Cross-floor elevator edge ids that are out
   * (elevatorsOut=e-elevator-1-2,e-elevator-b-1-2). Older links carry elevator
   * node ids instead; StepFreeApp normalizes both forms.
   */
  elevatorsOut?: string[];
  floor?: 1 | 2;
  /** Open the map editor on load (edit=1). */
  edit?: boolean;
}

/** Splits "a,b,,c" into ["a", "b", "c"], keeping the first occurrence of each id. */
function parseIdList(raw: string | null): string[] | undefined {
  if (!raw) return undefined;
  const ids = raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return ids.length > 0 ? [...new Set(ids)] : undefined;
}

export function parseRouteParams(search: string): RouteParams {
  const params = new URLSearchParams(search);
  const floorRaw = params.get("floor");
  const floor = floorRaw === "1" || floorRaw === "2" ? (Number(floorRaw) as 1 | 2) : undefined;
  return {
    from: params.get("from") ?? undefined,
    to: params.get("to") ?? undefined,
    stairs: params.get("stairs") === "0" ? false : undefined,
    elevatorOut: params.get("elevatorOut") === "1" ? true : undefined,
    elevatorsOut: parseIdList(params.get("elevatorsOut")),
    floor,
    edit: params.get("edit") === "1" ? true : undefined,
  };
}

export function toSearch(params: RouteParams): string {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.stairs === false) search.set("stairs", "0");
  if (params.elevatorOut) search.set("elevatorOut", "1");
  const elevatorsOut = params.elevatorsOut?.filter(Boolean) ?? [];
  if (elevatorsOut.length > 0) search.set("elevatorsOut", elevatorsOut.join(","));
  if (params.floor) search.set("floor", String(params.floor));
  if (params.edit) search.set("edit", "1");
  return search.toString();
}
