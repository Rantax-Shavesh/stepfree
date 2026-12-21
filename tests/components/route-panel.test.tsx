// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RoutePanel } from "../../components/RoutePanel";
import { findRoute } from "../../lib/graph";
import type { SchoolReport } from "../../lib/reports";
import { cedarGrove } from "../../seed/school";

afterEach(cleanup);

const places = cedarGrove.nodes.filter((node) => node.kind !== "hallway");

function renderPanel(overrides: Partial<ComponentProps<typeof RoutePanel>> = {}) {
  const props: ComponentProps<typeof RoutePanel> = {
    school: cedarGrove,
    places,
    fromId: "f1-lab",
    toId: "f2-211",
    onFromChange: vi.fn(),
    onToChange: vi.fn(),
    onSwap: vi.fn(),
    avoidStairs: true,
    onAvoidStairsChange: vi.fn(),
    elevatorOut: false,
    onElevatorOutChange: vi.fn(),
    route: null,
    onShowStairsRoute: vi.fn(),
    quickRoutes: [],
    onApplyQuickRoute: vi.fn(),
    reports: [],
    onOpenReport: vi.fn(),
    onRemoveReport: vi.fn(),
    storageBlocked: false,
    ...overrides,
  };
  return { props, ...render(<RoutePanel {...props} />) };
}

describe("RoutePanel", () => {
  it("renders the route summary and every step for a known route", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", { avoidStairs: true });
    expect(route).not.toBeNull();

    renderPanel({ route });

    expect(screen.getByText(`${Math.round(route!.distance / 10)} m`)).toBeInTheDocument();
    expect(screen.getByText("2 floors")).toBeInTheDocument();
    // The place selects also contain "Elevator A" options, so scope to the badge.
    expect(screen.getByText("Elevator A", { selector: "span" })).toBeInTheDocument();
    expect(screen.queryByText("Uses stairs")).not.toBeInTheDocument();
    for (const step of route!.steps) {
      expect(screen.getByText(step.text)).toBeInTheDocument();
    }
    expect(screen.getByText("Start at Science Lab 101")).toBeInTheDocument();
    expect(screen.getByText("Take Elevator A up to Floor 2")).toBeInTheDocument();
    expect(screen.getByText("Arrive at Room 211")).toBeInTheDocument();
  });

  it("shows the no-route card with the stairs button only when avoidStairs is true", async () => {
    const user = userEvent.setup();
    const { props, rerender } = renderPanel({ route: null, avoidStairs: true });

    expect(screen.getByText("No step-free route right now")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show stairs route" }));
    expect(props.onShowStairsRoute).toHaveBeenCalledTimes(1);

    rerender(<RoutePanel {...props} avoidStairs={false} />);

    expect(screen.getByText("No route right now")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Show stairs route" }),
    ).not.toBeInTheDocument();
  });

  it("renders the report list and calls the remove handler", async () => {
    const user = userEvent.setup();
    const reports: SchoolReport[] = [
      {
        id: "report-1",
        nodeId: "f1-lab",
        kind: "elevator",
        note: "Elevator door will not close",
        createdAt: "2026-01-02T03:04:05.000Z",
      },
      {
        id: "report-2",
        nodeId: "f1-cafeteria",
        kind: "other",
        note: "",
        createdAt: "2026-01-02T03:04:06.000Z",
      },
    ];
    const { props } = renderPanel({ reports });

    expect(screen.getByText("Elevator out - Science Lab 101")).toBeInTheDocument();
    expect(screen.getByText("Other issue - Cafeteria")).toBeInTheDocument();
    expect(screen.getByText("2 active - these places are avoided in routes.")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Remove report for Science Lab 101" }),
    );

    expect(props.onRemoveReport).toHaveBeenCalledWith("report-1");
  });

  it("warns when a route endpoint has an active report", () => {
    const reports: SchoolReport[] = [
      {
        id: "report-1",
        nodeId: "f1-lab",
        kind: "entrance",
        note: "",
        createdAt: "2026-01-02T03:04:05.000Z",
      },
    ];
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", { avoidStairs: true });

    renderPanel({ reports, route });

    expect(screen.getByText("Science Lab 101 is reported closed")).toBeInTheDocument();
    expect(screen.queryByText("Elevator A", { selector: "span" })).not.toBeInTheDocument();
  });

  it("mentions storage being blocked and opens the report dialog", async () => {
    const user = userEvent.setup();
    const { props } = renderPanel({ storageBlocked: true });

    expect(
      screen.getByText("Reports can't be saved in this browser - they will disappear when you reload."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Report" }));
    expect(props.onOpenReport).toHaveBeenCalledTimes(1);
  });
});
