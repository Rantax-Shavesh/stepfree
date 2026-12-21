import { describe, expect, it } from "vitest";
import { placeUrl, routeUrl } from "../lib/share-url";

describe("placeUrl", () => {
  it("links to a place as the route start at the site root", () => {
    expect(placeUrl("https://stepfree.example", "", "f1-lab")).toBe(
      "https://stepfree.example/?from=f1-lab",
    );
  });

  it("keeps the deploy base path and ignores trailing slashes", () => {
    expect(placeUrl("https://example.github.io/", "/stepfree/", "f2-211")).toBe(
      "https://example.github.io/stepfree/?from=f2-211",
    );
  });
});

describe("routeUrl", () => {
  it("returns the bare app URL when there are no params", () => {
    expect(routeUrl("https://stepfree.example", "", {})).toBe("https://stepfree.example/");
  });

  it("encodes the current route state the same way the address bar does", () => {
    expect(
      routeUrl("https://example.github.io", "/stepfree", {
        from: "f1-lab",
        to: "f2-211",
        stairs: false,
        elevatorsOut: ["e-elevator-a-1-2", "e-elevator-b-1-2"],
        floor: 2,
      }),
    ).toBe(
      "https://example.github.io/stepfree/?from=f1-lab&to=f2-211&stairs=0&elevatorsOut=e-elevator-a-1-2%2Ce-elevator-b-1-2&floor=2",
    );
  });

  it("keeps the legacy all-elevators-out flag when every elevator is out", () => {
    expect(
      routeUrl("https://stepfree.example", "", { elevatorOut: true, elevatorsOut: undefined }),
    ).toBe("https://stepfree.example/?elevatorOut=1");
  });
});
