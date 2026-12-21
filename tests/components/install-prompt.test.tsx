// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstallPrompt, INSTALL_PROMPT_EVENT } from "../../components/InstallPrompt";

type PromptOutcome = "accepted" | "dismissed";

function createPromptEvent(
  outcome: PromptOutcome = "accepted",
  prompt: () => Promise<void> = () => Promise.resolve(),
) {
  const promptMock = vi.fn(prompt);
  return Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: promptMock,
    userChoice: Promise.resolve({ outcome }),
  });
}

function setUserAgent(userAgent: string) {
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    value: userAgent,
  });
}

function setStandalone(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

beforeEach(() => {
  window.__deferredInstallPrompt = null;
  setStandalone(false);
  setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 Safari/537.36");
});

afterEach(() => {
  cleanup();
  window.__deferredInstallPrompt = null;
});

describe("InstallPrompt", () => {
  it("shows the install button when beforeinstallprompt fires after mounting", () => {
    render(<InstallPrompt />);

    expect(screen.queryByRole("button", { name: "Install app" })).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(createPromptEvent());
    });

    expect(screen.getByRole("button", { name: "Install app" })).toBeInTheDocument();
  });

  it("consumes a prompt captured before the component mounted", () => {
    window.__deferredInstallPrompt = createPromptEvent();

    render(<InstallPrompt />);

    expect(screen.getByRole("button", { name: "Install app" })).toBeInTheDocument();
    expect(window.__deferredInstallPrompt).toBeNull();
  });

  it("picks up a prompt stored later by the capture script", () => {
    render(<InstallPrompt />);

    act(() => {
      window.__deferredInstallPrompt = createPromptEvent();
      window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT));
    });

    expect(screen.getByRole("button", { name: "Install app" })).toBeInTheDocument();
  });

  it("calls prompt() once and hides the button after the choice", async () => {
    const user = userEvent.setup();
    const event = createPromptEvent("accepted");
    window.__deferredInstallPrompt = event;
    render(<InstallPrompt />);

    await user.click(screen.getByRole("button", { name: "Install app" }));

    expect(event.prompt).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Install app" })).not.toBeInTheDocument(),
    );
  });

  it("keeps the button hidden after a dismissed choice until a new prompt arrives", async () => {
    const user = userEvent.setup();
    window.__deferredInstallPrompt = createPromptEvent("dismissed");
    render(<InstallPrompt />);

    await user.click(screen.getByRole("button", { name: "Install app" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Install app" })).not.toBeInTheDocument(),
    );

    act(() => {
      window.dispatchEvent(createPromptEvent());
    });

    expect(screen.getByRole("button", { name: "Install app" })).toBeInTheDocument();
  });

  it("clears the button without an unhandled rejection when prompt() fails", async () => {
    const user = userEvent.setup();
    window.__deferredInstallPrompt = createPromptEvent("accepted", () =>
      Promise.reject(new Error("prompt already used")),
    );
    render(<InstallPrompt />);

    await user.click(screen.getByRole("button", { name: "Install app" }));

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Install app" })).not.toBeInTheDocument(),
    );
  });

  it("hides the button once the app was installed", () => {
    window.__deferredInstallPrompt = createPromptEvent();
    render(<InstallPrompt />);
    expect(screen.getByRole("button", { name: "Install app" })).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });

    expect(screen.queryByRole("button", { name: "Install app" })).not.toBeInTheDocument();
  });

  it("shows a dismissible Add to Home Screen hint on iOS instead of the install button", async () => {
    setUserAgent(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    );
    const user = userEvent.setup();
    render(<InstallPrompt />);

    expect(
      screen.getByText("Add to Home Screen: tap Share, then Add to Home Screen"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Install app" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Dismiss install hint" }));

    expect(
      screen.queryByText("Add to Home Screen: tap Share, then Add to Home Screen"),
    ).not.toBeInTheDocument();
  });

  it("hides both affordances when already running standalone", () => {
    setUserAgent(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    );
    setStandalone(true);
    window.__deferredInstallPrompt = createPromptEvent();

    render(<InstallPrompt />);

    expect(screen.queryByRole("button", { name: "Install app" })).not.toBeInTheDocument();
    expect(
      screen.queryByText("Add to Home Screen: tap Share, then Add to Home Screen"),
    ).not.toBeInTheDocument();
  });
});
