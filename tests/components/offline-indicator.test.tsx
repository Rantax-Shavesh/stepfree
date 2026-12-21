// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OfflineIndicator } from "../../components/OfflineIndicator";

let online = true;
let controller: object | null = null;

beforeEach(() => {
  online = true;
  controller = null;
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    get: () => online,
  });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    get: () => ({ controller }),
  });
});

afterEach(cleanup);

describe("OfflineIndicator", () => {
  it("keeps an empty status region in the DOM while online", () => {
    render(<OfflineIndicator />);

    const status = screen.getByRole("status");
    expect(status).toBeInTheDocument();
    expect(status).toBeEmptyDOMElement();
  });

  it("reads the connection state on mount", () => {
    online = false;
    render(<OfflineIndicator />);

    expect(screen.getByRole("status")).toHaveTextContent(/^Offline$/);
  });

  it("does not promise cached routes when no service worker controls the page", () => {
    render(<OfflineIndicator />);

    online = false;
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(/^Offline$/);
    expect(status).not.toHaveTextContent("routes still work");
  });

  it("says routes still work when the service worker controls the page", () => {
    controller = {};
    render(<OfflineIndicator />);

    online = false;
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });

    expect(screen.getByRole("status")).toHaveTextContent("Offline - routes still work");
  });

  it("clears the live region again when the browser comes back online", () => {
    render(<OfflineIndicator />);

    online = false;
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByRole("status")).toHaveTextContent(/^Offline$/);

    online = true;
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
