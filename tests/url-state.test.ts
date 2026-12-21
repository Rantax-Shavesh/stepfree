import { describe, expect, it } from "vitest";
import { parseRouteParams, toSearch } from "../lib/url-state";

describe("route URL state", () => {
  it("parses a full query", () => {
    expect(parseRouteParams("?from=f1-lab&to=f2-211&stairs=0&elevatorOut=1&floor=2")).toEqual({
      from: "f1-lab",
      to: "f2-211",
      stairs: false,
      elevatorOut: true,
      floor: 2,
    });
  });

  it("ignores unknown values", () => {
    expect(parseRouteParams("?floor=9&stairs=1&elevatorOut=0")).toEqual({
      from: undefined,
      to: undefined,
      stairs: undefined,
      elevatorOut: undefined,
      floor: undefined,
    });
  });

  it("round-trips", () => {
    const value = { from: "f1-gym", to: "f2-media", stairs: false, elevatorOut: true, floor: 1 as const };
    expect(parseRouteParams(`?${toSearch(value)}`)).toEqual(value);
  });

  it("omits defaults", () => {
    expect(toSearch({ from: "f1-gym", to: "f2-media", stairs: true })).toBe(
      "from=f1-gym&to=f2-media",
    );
  });
});
