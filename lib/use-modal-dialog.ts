import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface UseModalDialogOptions {
  /** Whether the dialog is mounted/open. The hook does nothing while false. */
  open: boolean;
  /** Called on Escape. May change every render; the hook always calls the latest one. */
  onClose: () => void;
  /** Control focused when the dialog opens, normally its first input. */
  initialFocus?: RefObject<HTMLElement | null>;
}

/**
 * Shared modal behavior for the app's dialogs: focus trap, Escape, focus
 * restore and an inert page behind the overlay.
 *
 * Returns the ref to put on the `role="dialog"` element. The overlay around it
 * should carry `data-modal-overlay`, so the hook knows which body child to keep
 * interactive while everything else is inert.
 */
export function useModalDialog({ open, onClose, initialFocus }: UseModalDialogOptions) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = initialFocus
      ? window.setTimeout(() => initialFocus.current?.focus(), 0)
      : undefined;

    // Everything outside the modal is inert while it is open, except the
    // print root (the print sign lives there) and the dialog's own overlay.
    const overlay = dialog?.closest("[data-modal-overlay]") ?? dialog;
    const inerted: HTMLElement[] = [];
    for (const child of Array.from(document.body.children)) {
      if (!(child instanceof HTMLElement)) continue;
      if (child.id === "print-root") continue;
      if (overlay && (child === overlay || child.contains(overlay))) continue;
      if (child.hasAttribute("inert")) continue;
      child.setAttribute("inert", "");
      inerted.push(child);
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (element) => !element.hasAttribute("disabled"),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (!active || !dialog.contains(active)) {
        // Focus escaped the dialog (e.g. programmatically): pull it back in.
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      for (const element of inerted) element.removeAttribute("inert");
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [open, initialFocus]);

  return dialogRef;
}
