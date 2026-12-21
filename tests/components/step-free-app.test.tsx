// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StepFreeApp } from "../../components/StepFreeApp";
import { PRINT_ROOT_ID } from "../../components/PrintPortal";
import { cedarGrove } from "../../seed/school";

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("StepFreeApp", () => {
  it("opens the floor of a shared from place instead of the default floor", async () => {
    // f2-211 is upstairs; the default start is on floor 1.
    window.history.replaceState(null, "", "/?from=f2-211");

    render(<StepFreeApp school={cedarGrove} />);

    expect(screen.getByLabelText("From")).toHaveValue("f2-211");
    expect(screen.getByRole("button", { name: "Upper Floor" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Ground Floor" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    // Let the print card's QR finish rendering inside act().
    await waitFor(() =>
      expect(document.querySelector(`#${PRINT_ROOT_ID} svg`)).not.toBeNull(),
    );
  });

  it("lets an explicit floor parameter override the from place", async () => {
    window.history.replaceState(null, "", "/?from=f2-211&floor=1");

    render(<StepFreeApp school={cedarGrove} />);

    expect(screen.getByRole("button", { name: "Ground Floor" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await waitFor(() =>
      expect(document.querySelector(`#${PRINT_ROOT_ID} svg`)).not.toBeNull(),
    );
  });
});
