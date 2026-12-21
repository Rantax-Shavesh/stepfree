"use client";

import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  createReport,
  fileToDataUrl,
  reportKindLabels,
  type ReportKind,
  type SchoolReport,
} from "@/lib/reports";
import type { SchoolNode } from "@/lib/types";

interface ReportDialogProps {
  open: boolean;
  places: SchoolNode[];
  onClose: () => void;
  onAdd: (report: SchoolReport) => void;
}

function kindsFor(node: SchoolNode | undefined): ReportKind[] {
  switch (node?.kind) {
    case "elevator":
      return ["elevator", "other"];
    case "restroom":
      return ["restroom", "other"];
    case "ramp":
      return ["ramp", "other"];
    case "entrance":
    case "exit":
      return ["entrance", "other"];
    default:
      return ["other"];
  }
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function ReportDialog({ open, places, onClose, onAdd }: ReportDialogProps) {
  const [nodeId, setNodeId] = useState("");
  const [kind, setKind] = useState<ReportKind>("other");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const placeSelect = useRef<HTMLSelectElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const selectedNode = places.find((place) => place.id === nodeId);
  const allowedKinds = kindsFor(selectedNode);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    setNodeId("");
    setKind("other");
    setNote("");
    setPhoto(undefined);
    setError(null);
    const timer = window.setTimeout(() => placeSelect.current?.focus(), 0);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => !element.hasAttribute("disabled"),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!allowedKinds.includes(kind)) setKind(allowedKinds[0]);
    // Only re-check when the selected place changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId]);

  if (!open) return null;

  async function handlePhoto(file: File | undefined) {
    if (!file) {
      setPhoto(undefined);
      return;
    }
    try {
      setPhoto(await fileToDataUrl(file));
      setError(null);
    } catch {
      setError("That image could not be read. Try a JPG or PNG.");
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!nodeId) {
      setError("Pick a place first.");
      return;
    }
    onAdd(createReport({ nodeId, kind, note, photo }));
    onClose();
  }

  const selectClass =
    "w-full rounded-xl border border-line bg-card px-3 py-2.5 text-sm font-medium outline-none transition focus:border-route focus:ring-2 focus:ring-route/20 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        className="w-full max-w-md rounded-2xl border border-line bg-card p-5 shadow-soft"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="report-title" className="font-display text-lg font-semibold tracking-tight">
              Report a problem
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Reported places are avoided when StepFree plans a route.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-muted transition hover:border-ink/30 hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="report-place" className="mb-1.5 block text-xs font-medium text-muted">
              Where
            </label>
            <select
              id="report-place"
              ref={placeSelect}
              className={selectClass}
              value={nodeId}
              onChange={(event) => setNodeId(event.target.value)}
            >
              <option value="" disabled>
                Choose a place
              </option>
              {places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.label} - Floor {place.floor}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-kind" className="mb-1.5 block text-xs font-medium text-muted">
              What is wrong
            </label>
            <select
              id="report-kind"
              className={selectClass}
              value={kind}
              disabled={!nodeId}
              onChange={(event) => setKind(event.target.value as ReportKind)}
            >
              {allowedKinds.map((option) => (
                <option key={option} value={option}>
                  {reportKindLabels[option]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-note" className="mb-1.5 block text-xs font-medium text-muted">
              Details (optional)
            </label>
            <textarea
              id="report-note"
              rows={2}
              maxLength={200}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Elevator door will not close, ramp has ice..."
              className="w-full resize-none rounded-xl border border-line bg-card px-3 py-2.5 text-sm outline-none transition focus:border-route focus:ring-2 focus:ring-route/20"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted" htmlFor="report-photo">
              <Camera className="h-3.5 w-3.5" aria-hidden />
              Photo (optional)
            </label>
            <input
              id="report-photo"
              type="file"
              accept="image/*"
              onChange={(event) => void handlePhoto(event.target.files?.[0])}
              className="block w-full text-xs text-muted file:mr-3 file:rounded-lg file:border file:border-line file:bg-paper file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink hover:file:border-ink/30"
            />
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="Photo preview" className="mt-2 h-16 w-24 rounded-lg border border-line object-cover" />
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="text-xs font-medium text-hazardText">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-ink/90"
            >
              Add report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
