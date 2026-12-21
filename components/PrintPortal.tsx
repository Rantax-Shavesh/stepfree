"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Body-level container the print stylesheet shows on paper (see globals.css). */
export const PRINT_ROOT_ID = "print-root";

interface PrintPortalProps {
  children: ReactNode;
}

/**
 * Portals print-only content into a body-level #print-root container.
 *
 * Printing hides everything except that container, so content nested in a
 * fixed overlay (the QR dialog) or in the app layout cannot leak onto paper,
 * repeat on every page, or paginate the rest of the app behind the card.
 */
export function PrintPortal({ children }: PrintPortalProps) {
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let root = document.getElementById(PRINT_ROOT_ID);
    if (!root) {
      root = document.createElement("div");
      root.id = PRINT_ROOT_ID;
      document.body.appendChild(root);
    }
    setContainer(root);
  }, []);

  return container ? createPortal(children, container) : null;
}
