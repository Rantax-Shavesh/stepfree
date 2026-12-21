// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SchoolMap } from "../../components/SchoolMap";
import { findRoute } from "../../lib/graph";
import { cedarGrove } from "../../seed/school";

afterEach(cleanup);

beforeEach(() => {
  // jsdom has no matchMedia; SchoolMap only reads it when a route is shown.
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

function renderMap(overrides: Partial<ComponentProps<typeof SchoolMap>> = {}) {
  const props: ComponentProps<typeof SchoolMap> = {
    school: cedarGrove,
    activeFloor: 1,
    onFloorChange: vi.fn(),
    route: null,
    fromId: "f1-lab",
    toId: "f2-211",
    reportNodeIds: [],
    closedElevatorIds: [],
    editing: false,
    editMode: "select",
    selectedNodeId: null,
    connectFromId: null,
    onToggleEdit: vi.fn(),
    onMapClick: vi.fn(),
    onNodeClick: vi.fn(),
    onNodeMove: vi.fn(),
    onBackgroundClick: vi.fn(),
    ...overrides,
  };
  return { props, ...render(<SchoolMap {...props} />) };
}

describe("SchoolMap", () => {
  it("switches floors through the floor tabs", async () => {
    const user = userEvent.setup();
    const { props, rerender } = renderMap();

    expect(screen.getByRole("button", { name: "Ground Floor" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Upper Floor" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await user.click(screen.getByRole("button", { name: "Upper Floor" }));
    expect(props.onFloorChange).toHaveBeenCalledWith(2);

    rerender(<SchoolMap {...props} activeFloor={2} />);

    expect(screen.getByRole("button", { name: "Upper Floor" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Ground Floor" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(
      screen.getByRole("img", { name: "Upper Floor floor plan of Cedar Grove High School" }),
    ).toBeInTheDocument();
  });

  it("makes edit-mode nodes keyboard reachable and selects them with Enter", async () => {
    const user = userEvent.setup();
    const { props } = renderMap({ editing: true });

    const node = screen.getByRole("button", { name: "Science Lab 101, floor 1" });
    expect(node).toHaveAttribute("tabindex", "0");

    node.focus();
    expect(node).toHaveFocus();

    await user.keyboard("{Enter}");

    expect(props.onNodeClick).toHaveBeenCalledWith("f1-lab");
  });

  it("moves an edit-mode node with the arrow keys", async () => {
    const user = userEvent.setup();
    const { props } = renderMap({ editing: true });

    screen.getByRole("button", { name: "Science Lab 101, floor 1" }).focus();
    await user.keyboard("{ArrowUp}");

    expect(props.onNodeMove).toHaveBeenCalledWith("f1-lab", { x: 900, y: 612 });
  });

  it("marks only the elevator that is closed", () => {
    const { container } = renderMap({ closedElevatorIds: ["f1-elevator"] });

    expect(container.querySelectorAll(".elevator-closed")).toHaveLength(1);
    expect(
      container.querySelector('[data-node-id="f1-elevator"] .elevator-closed'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-node-id="f1-elevator-b"] .elevator-closed'),
    ).toBeNull();
  });

  it("draws no elevator marking when every elevator is open", () => {
    const { container } = renderMap();

    expect(container.querySelectorAll(".elevator-closed")).toHaveLength(0);
  });

  it("does not dash the walkable hallway edge into a closed elevator", () => {
    const { container } = renderMap({ closedElevatorIds: ["f1-elevator"] });

    expect(
      container.querySelector('[data-node-id="f1-elevator"] .elevator-closed'),
    ).not.toBeNull();

    // The lobby hallway stays open for routing, so it is not drawn as a hazard.
    const lobbyEdge = container.querySelector('line[data-edge-id="e1-elevator"]');
    expect(lobbyEdge).not.toBeNull();
    expect(lobbyEdge).not.toHaveAttribute("stroke-dasharray");
    expect(container.querySelectorAll('line[stroke-dasharray="8 5"]')).toHaveLength(0);
  });

  it("draws the route polyline for the active floor only", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", { avoidStairs: true });
    expect(route).not.toBeNull();

    const { container, props, rerender } = renderMap({ route });

    const pointsFor = (floor: 1 | 2) =>
      route!.path
        .filter((node) => node.floor === floor)
        .map((node) => `${node.x},${node.y}`)
        .join(" ");

    const lines = container.querySelectorAll("polyline.route-line");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toHaveAttribute("points", pointsFor(1));

    rerender(<SchoolMap {...props} activeFloor={2} />);

    const upperLines = container.querySelectorAll("polyline.route-line");
    expect(upperLines).toHaveLength(1);
    expect(upperLines[0]).toHaveAttribute("points", pointsFor(2));
  });
});
