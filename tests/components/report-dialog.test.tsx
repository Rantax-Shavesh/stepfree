// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReportDialog } from "../../components/ReportDialog";
import { cedarGrove } from "../../seed/school";
import type { SchoolNode } from "../../lib/types";

afterEach(cleanup);

const places = cedarGrove.nodes.filter((node) => node.kind !== "hallway");

function Harness({ places: options }: { places: SchoolNode[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open report
      </button>
      <ReportDialog
        open={open}
        places={options}
        onClose={() => setOpen(false)}
        onAdd={vi.fn()}
      />
    </div>
  );
}

async function openDialog() {
  const user = userEvent.setup();
  render(<Harness places={places} />);
  await user.click(screen.getByRole("button", { name: "Open report" }));
  return { user, dialog: screen.getByRole("dialog", { name: "Report a problem" }) };
}

describe("ReportDialog", () => {
  it("opens and shows an error when submitting without a place", async () => {
    const { user, dialog } = await openDialog();

    expect(dialog).toBeInTheDocument();
    expect(screen.getByLabelText("What is wrong")).toBeDisabled();

    await user.click(within(dialog).getByRole("button", { name: "Add report" }));

    expect(screen.getByText("Pick a place first.")).toBeInTheDocument();
  });

  it("filters the kind options by the selected place's type", async () => {
    const { user } = await openDialog();
    const kind = screen.getByLabelText("What is wrong");

    await user.selectOptions(screen.getByLabelText("Where"), "f1-elevator");
    expect(kind).toBeEnabled();
    expect(
      within(kind)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Elevator out", "Other issue"]);

    await user.selectOptions(screen.getByLabelText("Where"), "f1-restroom");
    expect(
      within(kind)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Restroom closed", "Other issue"]);
  });

  it("closes on Escape", async () => {
    const { user } = await openDialog();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("returns focus to the trigger after closing", async () => {
    const user = userEvent.setup();
    render(<Harness places={places} />);
    const trigger = screen.getByRole("button", { name: "Open report" });

    await user.click(trigger);
    await waitFor(() => expect(screen.getByLabelText("Where")).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Close report dialog" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("wraps Tab focus inside the dialog", async () => {
    const { user, dialog } = await openDialog();
    await waitFor(() => expect(screen.getByLabelText("Where")).toHaveFocus());

    const last = within(dialog).getByRole("button", { name: "Add report" });
    last.focus();
    await user.tab();
    expect(within(dialog).getByRole("button", { name: "Close report dialog" })).toHaveFocus();

    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it("makes the page behind the dialog inert while it is open", async () => {
    const background = document.createElement("div");
    background.textContent = "Background";
    document.body.appendChild(background);
    try {
      const { user } = await openDialog();

      expect(background).toHaveAttribute("inert");

      await user.keyboard("{Escape}");

      expect(background).not.toHaveAttribute("inert");
    } finally {
      background.remove();
    }
  });
});
