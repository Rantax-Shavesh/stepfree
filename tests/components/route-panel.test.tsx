// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RoutePanel } from "../../components/RoutePanel";
import { PRINT_ROOT_ID } from "../../components/PrintPortal";
import { findRoute } from "../../lib/graph";
import type { SchoolReport } from "../../lib/reports";
import { cedarGrove } from "../../seed/school";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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
    elevators: [
      { label: "Elevator A", out: false, onChange: vi.fn() },
      { label: "Elevator B", out: false, onChange: vi.fn() },
    ],
    route: null,
    onShowStairsRoute: vi.fn(),
    quickRoutes: [],
    onApplyQuickRoute: vi.fn(),
    reports: [],
    onOpenReport: vi.fn(),
    onRemoveReport: vi.fn(),
    storageBlocked: false,
    shareParams: { from: "f1-lab", to: "f2-211" },
    ...overrides,
  };
  return { props, ...render(<RoutePanel {...props} />) };
}

describe("RoutePanel", () => {
  it("renders the route summary and every step for a known route", () => {
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", { avoidStairs: true });
    expect(route).not.toBeNull();

    const { container } = renderPanel({ route });

    expect(screen.getByText(`${Math.round(route!.distance / 10)} m`)).toBeInTheDocument();
    expect(screen.getByText("2 floors")).toBeInTheDocument();
    // The place selects also contain "Elevator B" options, so scope to the badge.
    expect(screen.getByText("Elevator B", { selector: "span" })).toBeInTheDocument();
    expect(screen.queryByText("Uses stairs")).not.toBeInTheDocument();
    // The print card repeats the steps; assert the visible list first.
    const visibleSteps = container.querySelector("ol")!;
    for (const step of route!.steps) {
      expect(within(visibleSteps).getByText(step.text)).toBeInTheDocument();
    }
    expect(within(visibleSteps).getByText("Start at Science Lab 101")).toBeInTheDocument();
    expect(within(visibleSteps).getByText("Take Elevator B up to Floor 2")).toBeInTheDocument();
    expect(within(visibleSteps).getByText("Arrive at Room 211")).toBeInTheDocument();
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

  it("replaces the route summary and steps with a warning when a route endpoint has an active report", () => {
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

    const { container } = renderPanel({ reports, route });

    expect(screen.getByText("Science Lab 101 is reported closed")).toBeInTheDocument();
    // The warning card replaces the route summary badge and the step list.
    expect(screen.queryByText(`${Math.round(route!.distance / 10)} m`)).not.toBeInTheDocument();
    expect(container.querySelector("ol")).toBeNull();
    expect(screen.queryByText("Start at Science Lab 101")).not.toBeInTheDocument();
  });

  it("renders an outage toggle per elevator and calls its handler", async () => {
    const user = userEvent.setup();
    const onElevatorA = vi.fn();
    const onElevatorB = vi.fn();
    renderPanel({
      elevators: [
        { label: "Elevator A", out: false, onChange: onElevatorA },
        { label: "Elevator B", out: true, onChange: onElevatorB },
      ],
    });

    expect(screen.getByRole("checkbox", { name: "Elevator A is out of service" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Elevator B is out of service" })).toBeChecked();

    await user.click(screen.getByRole("checkbox", { name: "Elevator A is out of service" }));

    expect(onElevatorA).toHaveBeenCalledWith(true);
    expect(onElevatorB).not.toHaveBeenCalled();
  });

  it("explains when every elevator is out of service", () => {
    renderPanel({
      route: null,
      elevators: [
        { label: "Elevator A", out: true, onChange: vi.fn() },
        { label: "Elevator B", out: true, onChange: vi.fn() },
      ],
    });

    expect(screen.getByText(/Every elevator is out of service right now/)).toBeInTheDocument();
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

  it("portals a print route card with the steps, QR and share URL, and prints on demand", async () => {
    const user = userEvent.setup();
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    const route = findRoute(cedarGrove, "f1-lab", "f2-211", { avoidStairs: true });
    expect(route).not.toBeNull();

    const { container } = renderPanel({ route });

    const card = screen.getByTestId("route-print-card");
    // Body-level print root, not nested in the route panel or the app layout.
    const printRoot = document.getElementById(PRINT_ROOT_ID);
    expect(printRoot).not.toBeNull();
    expect(printRoot!.contains(card)).toBe(true);
    expect(container.contains(card)).toBe(false);
    expect(within(card).getByText("StepFree route card")).toBeInTheDocument();
    expect(within(card).getByText("Science Lab 101 → Room 211")).toBeInTheDocument();
    expect(
      within(card).getByText(new RegExp(`${Math.round(route!.distance / 10)} m`)),
    ).toBeInTheDocument();
    expect(within(card).getAllByRole("listitem")).toHaveLength(route!.steps.length);
    expect(within(card).getByText(/localhost.*from=f1-lab/)).toBeInTheDocument();
    expect(card.querySelector('[role="img"]')).not.toBeNull();
    // Let the QR finish rendering inside act().
    await waitFor(() => expect(card.querySelector("svg")).not.toBeNull());

    await user.click(screen.getByRole("button", { name: "Print route" }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("shows neither the print button nor the print card without a route", () => {
    renderPanel({ route: null });

    expect(screen.queryByTestId("route-print-card")).toBeNull();
    expect(screen.queryByRole("button", { name: "Print route" })).not.toBeInTheDocument();
  });
});
