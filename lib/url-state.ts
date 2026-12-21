export interface RouteParams {
  from?: string;
  to?: string;
  /** False when the user allowed stairs. */
  stairs?: boolean;
  elevatorOut?: boolean;
  floor?: 1 | 2;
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
    floor,
  };
}

export function toSearch(params: RouteParams): string {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.stairs === false) search.set("stairs", "0");
  if (params.elevatorOut) search.set("elevatorOut", "1");
  if (params.floor) search.set("floor", String(params.floor));
  return search.toString();
}
