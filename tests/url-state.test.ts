import { describe, expect, it } from "vitest";
import { parseRouteParams, toSearch } from "../lib/url-state";

describe("route URL state", () => {
  it("parses a full query", () => {
    expect(
      parseRouteParams("?from=f1-lab&to=f2-211&stairs=0&elevatorOut=1&floor=2&edit=1"),
    ).toEqual({
      from: "f1-lab",
      to: "f2-211",
      stairs: false,
      elevatorOut: true,
      elevatorsOut: undefined,
      floor: 2,
      edit: true,
    });
  });

  it("treats edit=1 as an editor launch flag and ignores other values", () => {
    expect(parseRouteParams("?edit=1").edit).toBe(true);
    expect(parseRouteParams("?edit=0").edit).toBeUndefined();
    expect(parseRouteParams("?edit=true").edit).toBeUndefined();
  });

  it("parses a partial elevator outage", () => {
    expect(parseRouteParams("?elevatorsOut=f1-elevator,f2-elevator-b")).toEqual({
      from: undefined,
      to: undefined,
      stairs: undefined,
      elevatorOut: undefined,
      elevatorsOut: ["f1-elevator", "f2-elevator-b"],
      floor: undefined,
    });
  });

  it("still parses a legacy all-elevators-out link", () => {
    expect(parseRouteParams("?elevatorOut=1").elevatorOut).toBe(true);
  });

  it("drops blank and duplicate elevator ids", () => {
    expect(
      parseRouteParams("?elevatorsOut=f1-elevator,,f1-elevator,%20f2-elevator%20").elevatorsOut,
    ).toEqual(["f1-elevator", "f2-elevator"]);
    expect(parseRouteParams("?elevatorsOut=").elevatorsOut).toBeUndefined();
  });

  it("ignores unknown values", () => {
    expect(parseRouteParams("?floor=9&stairs=1&elevatorOut=0")).toEqual({
      from: undefined,
      to: undefined,
      stairs: undefined,
      elevatorOut: undefined,
      elevatorsOut: undefined,
      floor: undefined,
    });
  });

  it("round-trips", () => {
    const value = { from: "f1-gym", to: "f2-media", stairs: false, elevatorOut: true, floor: 1 as const };
    expect(parseRouteParams(`?${toSearch(value)}`)).toEqual(value);
  });

  it("round-trips a partial outage", () => {
    const value = {
      from: "f1-lab",
      elevatorsOut: ["e-elevator-1-2", "e-elevator-b-1-2"],
      floor: 2 as const,
    };
    expect(parseRouteParams(`?${toSearch(value)}`)).toEqual(value);
  });

  it("round-trips the editor flag", () => {
    expect(parseRouteParams(`?${toSearch({ edit: true })}`)).toEqual({ edit: true });
    expect(toSearch({ edit: true })).toBe("edit=1");
  });

  it("omits defaults", () => {
    expect(toSearch({ from: "f1-gym", to: "f2-media", stairs: true })).toBe(
      "from=f1-gym&to=f2-media",
    );
  });
});
