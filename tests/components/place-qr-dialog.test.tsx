// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlaceQrDialog } from "../../components/PlaceQrDialog";
import { BASE_PATH } from "../../lib/base-path";
import { placeUrl } from "../../lib/share-url";
import { cedarGrove } from "../../seed/school";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const lab = cedarGrove.nodes.find((node) => node.id === "f1-lab")!;
const room = cedarGrove.nodes.find((node) => node.id === "f2-211")!;

function expectedUrl(nodeId: string): string {
  return placeUrl(window.location.origin, BASE_PATH, nodeId);
}

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Share place
      </button>
      <PlaceQrDialog open={open} place={lab} onClose={() => setOpen(false)} />
    </div>
  );
}

async function openDialog() {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole("button", { name: "Share place" }));
  const dialog = screen.getByRole("dialog", { name: "Share Science Lab 101" });
  return { user, dialog };
}

describe("PlaceQrDialog", () => {
  it("shows the share URL for a known place", async () => {
    await openDialog();

    expect(screen.getByLabelText("Link")).toHaveValue(expectedUrl("f1-lab"));
    expect((screen.getByLabelText("Link") as HTMLInputElement).value).toContain("?from=f1-lab");
  });

  it("derives the URL from the place instead of showing the previous one", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<PlaceQrDialog open place={lab} onClose={onClose} />);
    expect(screen.getByLabelText("Link")).toHaveValue(expectedUrl("f1-lab"));

    rerender(<PlaceQrDialog open place={room} onClose={onClose} />);

    const dialog = screen.getByRole("dialog", { name: "Share Room 211" });
    expect(within(dialog).getByLabelText("Link")).toHaveValue(expectedUrl("f2-211"));
    // The previous code is dropped immediately, not painted for a frame.
    expect(
      within(dialog).getByRole("img", { name: "QR code for Room 211" }),
    ).toBeEmptyDOMElement();
  });

  it("closes on Escape", async () => {
    const { user } = await openDialog();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("returns focus to the trigger after closing", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Share place" });

    await user.click(trigger);
    await waitFor(() => expect(screen.getByLabelText("Link")).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Close QR dialog" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("keeps focus when the place is renamed", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<PlaceQrDialog open place={lab} onClose={onClose} />);
    const input = screen.getByLabelText("Link");
    await waitFor(() => expect(input).toHaveFocus());

    rerender(<PlaceQrDialog open place={{ ...lab, label: "Renamed Lab" }} onClose={onClose} />);

    expect(screen.getByRole("dialog", { name: "Share Renamed Lab" })).toBeInTheDocument();
    expect(input).toHaveFocus();
    expect(input).toHaveValue(expectedUrl("f1-lab"));
  });

  it("disables the actions until the QR code is ready", async () => {
    render(<PlaceQrDialog open place={lab} onClose={vi.fn()} />);
    const download = screen.getByRole("button", { name: /download svg/i });
    const print = screen.getByRole("button", { name: "Print" });

    expect(download).toBeDisabled();
    expect(print).toBeDisabled();

    await waitFor(() => expect(download).toBeEnabled());
    expect(print).toBeEnabled();
  });

  it("reuses one encoding for the dialog and the print sign", async () => {
    const { dialog } = await openDialog();
    await waitFor(() =>
      expect(within(dialog).getByRole("img", { name: "QR code for Science Lab 101" })).not.toBeEmptyDOMElement(),
    );

    const dialogQr = within(dialog).getByRole("img", { name: "QR code for Science Lab 101" });
    const printQr = screen.getByRole("img", { name: "Printable QR code for Science Lab 101" });
    expect(printQr.querySelector("svg")!.innerHTML).toBe(dialogQr.querySelector("svg")!.innerHTML);
  });

  it("makes the page inert while open, except the dialog and the print root", async () => {
    const background = document.createElement("div");
    background.textContent = "Background";
    document.body.appendChild(background);
    try {
      const { user } = await openDialog();

      expect(background).toHaveAttribute("inert");
      expect(document.getElementById("print-root")).not.toHaveAttribute("inert");

      await user.keyboard("{Escape}");

      expect(background).not.toHaveAttribute("inert");
    } finally {
      background.remove();
    }
  });
});

describe("PlaceQrDialog download", () => {
  beforeEach(() => {
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(() => "blob:qr"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
  });

  it("saves the encoded SVG through a temporary anchor", async () => {
    const anchors: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      anchors.push(this);
    });

    const { user } = await openDialog();
    const download = screen.getByRole("button", { name: /download svg/i });
    await waitFor(() => expect(download).toBeEnabled());
    await user.click(download);

    const createObjectURL = vi.mocked(URL.createObjectURL);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0] as Blob;
    expect(blob.type).toBe("image/svg+xml;charset=utf-8");
    const markup = await blob.text();
    expect(markup).toContain("<svg");
    // Intrinsic size: the saved file is not letterboxed when opened.
    expect(markup).toContain('width="180"');
    expect(markup).toContain('height="180"');

    expect(anchors).toHaveLength(1);
    expect(anchors[0].download).toBe("f1-lab-qr.svg");

    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:qr"), {
      timeout: 2500,
    });
  });
});
