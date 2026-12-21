"use client";

import { Download, Printer, X } from "lucide-react";
import { useMemo, useRef } from "react";
import { BASE_PATH } from "@/lib/base-path";
import { placeUrl } from "@/lib/share-url";
import type { SchoolNode } from "@/lib/types";
import { useModalDialog } from "@/lib/use-modal-dialog";
import { PrintPortal } from "./PrintPortal";
import { QrSvg, useQrMarkup } from "./QrCode";

interface PlaceQrDialogProps {
  open: boolean;
  place: SchoolNode | null;
  onClose: () => void;
}

/**
 * "Put it on the door": a QR for one place that can be downloaded or printed.
 * Modal behavior (focus trap, Escape, focus restore) lives in useModalDialog.
 */
export function PlaceQrDialog({ open, place, onClose }: PlaceQrDialogProps) {
  const urlInput = useRef<HTMLInputElement | null>(null);
  const dialogRef = useModalDialog({ open, onClose, initialFocus: urlInput });

  // Derived during render, never stored by an effect: reopening for another
  // place cannot paint the previous URL for a frame.
  const placeId = place?.id ?? "";
  const url = useMemo(() => {
    if (!placeId) return "";
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    return placeUrl(origin, BASE_PATH, placeId);
  }, [placeId]);

  // One encoding, shared by the dialog code and the print sign.
  const markup = useQrMarkup(open ? url : "", 180);
  const ready = markup.length > 0;

  if (!open || !place) return null;

  /** Canvas-free download: the encoded SVG is saved as a .svg file. */
  function downloadSvg() {
    if (!place || !markup) return;
    const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = `${place.id}-qr.svg`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  return (
    <div
      data-modal-overlay
      className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-title"
        aria-describedby="qr-description"
        tabIndex={-1}
        className="w-full max-w-sm rounded-2xl border border-line bg-card p-5 shadow-soft outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="qr-title" className="font-display text-lg font-semibold tracking-tight">
              Share {place.label}
            </h2>
            <p id="qr-description" className="mt-0.5 text-sm text-muted">
              Scan to open the step-free route from here
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR dialog"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-muted transition hover:border-ink/30 hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="mt-4 grid place-items-center rounded-xl border border-line bg-white p-4">
          <QrSvg markup={markup} size={180} title={`QR code for ${place.label}`} />
        </div>

        <label htmlFor="qr-url" className="mb-1.5 mt-4 block text-xs font-medium text-muted">
          Link
        </label>
        <input
          id="qr-url"
          ref={urlInput}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          onClick={(event) => event.currentTarget.select()}
          className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink"
        />

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={downloadSvg}
            disabled={!ready}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-line disabled:hover:text-muted"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            Download SVG
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!ready}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-medium text-paper transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-ink"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden />
            Print
          </button>
        </div>

        {/* Door sign: portaled to the body-level print root so it prints once,
            outside this fixed overlay, instead of repeating on every page.
            It reuses the dialog's encoding instead of encoding the URL again. */}
        <PrintPortal>
          <div className="mt-6" data-testid="place-print-sign">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">StepFree</p>
            <h3 className="mt-1 font-display text-xl font-semibold">{place.label}</h3>
            <p className="text-sm text-muted">Scan to open the step-free route from here.</p>
            <div className="mt-3 flex items-center gap-4">
              <QrSvg markup={markup} size={132} title={`Printable QR code for ${place.label}`} />
              <p className="min-w-0 break-all text-xs">{url}</p>
            </div>
          </div>
        </PrintPortal>
      </div>
    </div>
  );
}
