"use client";

import {
  Download,
  GitBranch,
  MapPinPlus,
  MousePointer2,
  QrCode,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { isSchool } from "@/lib/map-edits";
import type { EditMode, NodeKind, School, SchoolNode } from "@/lib/types";
import { PlaceQrDialog } from "./PlaceQrDialog";

const kindLabels: Record<NodeKind, string> = {
  room: "Room",
  hallway: "Hallway",
  elevator: "Elevator",
  stairs: "Stairs",
  ramp: "Ramp",
  entrance: "Entrance",
  exit: "Exit",
  restroom: "Restroom",
};

const kindOptions = Object.keys(kindLabels) as NodeKind[];

const modes: { id: EditMode; label: string; icon: typeof MousePointer2; hint: string }[] = [
  { id: "select", label: "Select", icon: MousePointer2, hint: "Click a place to edit it, drag to move it." },
  { id: "add", label: "Add place", icon: MapPinPlus, hint: "Click anywhere on the plan to add a place." },
  { id: "connect", label: "Connect", icon: GitBranch, hint: "Click two places to connect them." },
];

interface MapEditorPanelProps {
  school: School;
  editMode: EditMode;
  onEditModeChange: (mode: EditMode) => void;
  selectedNode: SchoolNode | null;
  connectFromId: string | null;
  connectError: string | null;
  storageStatus: "saved" | "blocked";
  onRename: (id: string, label: string) => void;
  onKindChange: (id: string, kind: NodeKind) => void;
  onDeleteNode: (id: string) => void;
  onDeleteEdge: (id: string) => void;
  onCancelConnect: () => void;
  onReset: () => void;
  onExport: () => void;
  onImportSchool: (school: School) => void;
}

export function MapEditorPanel({
  school,
  editMode,
  onEditModeChange,
  selectedNode,
  connectFromId,
  connectError,
  storageStatus,
  onRename,
  onKindChange,
  onDeleteNode,
  onDeleteEdge,
  onCancelConnect,
  onReset,
  onExport,
  onImportSchool,
}: MapEditorPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [importMessage, setImportMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(
    null,
  );
  const nodeById = new Map(school.nodes.map((node) => [node.id, node]));
  const selectedEdges = selectedNode
    ? school.edges.filter((edge) => edge.from === selectedNode.id || edge.to === selectedNode.id)
    : [];

  const activeMode = modes.find((mode) => mode.id === editMode) ?? modes[0];

  // A pending delete confirm or share dialog only applies to the place it was opened for.
  useEffect(() => {
    setConfirmDeleteId(null);
    setShareOpen(false);
  }, [selectedNode?.id]);

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImportMessage(null);
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isSchool(parsed) || parsed.floors.length === 0 || parsed.nodes.length === 0) {
        setImportMessage({
          tone: "error",
          text: "That file is not a valid school map. Import the JSON exported from this editor.",
        });
        return;
      }
      onImportSchool(parsed);
      setImportMessage({ tone: "ok", text: `Loaded ${parsed.name} - ${parsed.nodes.length} places.` });
    } catch {
      setImportMessage({
        tone: "error",
        text: "Could not read that file. Import the JSON exported from this editor.",
      });
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
      <h1 className="font-display text-lg font-semibold tracking-tight">Edit the map</h1>
      <p className="mt-1 text-sm text-muted">
        Changes are saved in this browser and used by the route planner immediately.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-1.5" role="group" aria-label="Edit mode">
        {modes.map((mode) => {
          const Icon = mode.icon;
          const active = mode.id === editMode;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onEditModeChange(mode.id)}
              aria-pressed={active}
              className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-medium transition ${
                active
                  ? "border-ink bg-ink text-paper"
                  : "border-line text-muted hover:border-ink/30 hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {mode.label}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted">{activeMode.hint}</p>

      {editMode === "connect" && connectFromId ? (
        <div
          aria-live="polite"
          className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-lift/10 px-3 py-2"
        >
          <p className="text-xs font-medium text-lift">
            Connecting from {nodeById.get(connectFromId)?.label ?? connectFromId} - click the second
            place.
          </p>
          <button
            type="button"
            onClick={onCancelConnect}
            aria-label="Cancel connection"
            className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-lift transition hover:bg-white/60"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      ) : null}

      {connectError ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-hazard/30 bg-hazard/5 px-3 py-2 text-xs font-medium text-hazardText"
        >
          {connectError}
        </p>
      ) : null}

      <div className="mt-4 border-t border-line pt-4">
        {selectedNode ? (
          <div className="space-y-3">
            <div>
              <label htmlFor="place-label" className="mb-1.5 block text-xs font-medium text-muted">
                Name
              </label>
              <input
                id="place-label"
                value={selectedNode.label}
                maxLength={40}
                onChange={(event) => onRename(selectedNode.id, event.target.value)}
                className="w-full rounded-xl border border-line bg-card px-3 py-2 text-sm font-medium outline-none transition focus:border-route focus:ring-2 focus:ring-route/20"
              />
            </div>

            <div>
              <label htmlFor="place-kind" className="mb-1.5 block text-xs font-medium text-muted">
                Type
              </label>
              <select
                id="place-kind"
                value={selectedNode.kind}
                onChange={(event) => onKindChange(selectedNode.id, event.target.value as NodeKind)}
                className="w-full rounded-xl border border-line bg-card px-3 py-2 text-sm font-medium outline-none transition focus:border-route focus:ring-2 focus:ring-route/20"
              >
                {kindOptions.map((kind) => (
                  <option key={kind} value={kind}>
                    {kindLabels[kind]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">
                Connections ({selectedEdges.length})
              </p>
              {selectedEdges.length === 0 ? (
                <p className="text-xs text-muted">Not connected to anything yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {selectedEdges.map((edge) => {
                    const otherId = edge.from === selectedNode.id ? edge.to : edge.from;
                    const other = nodeById.get(otherId);
                    return (
                      <li
                        key={edge.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-paper px-2.5 py-1.5"
                      >
                        <span className="min-w-0 truncate text-xs">
                          {other?.label ?? otherId}{" "}
                          <span className="text-muted">
                            · {edge.kind}
                            {edge.accessible ? "" : " · not step-free"}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteEdge(edge.id)}
                          aria-label={`Remove connection to ${other?.label ?? otherId}`}
                          className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted transition hover:bg-card hover:text-hazardText"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {confirmDeleteId === selectedNode.id ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    onDeleteNode(selectedNode.id);
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-hazard px-3 py-2 text-xs font-medium text-white transition hover:bg-hazard/90"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  Really delete?
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="rounded-xl border border-line px-3 py-2 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink"
                >
                  <QrCode className="h-3.5 w-3.5" aria-hidden />
                  Share / QR
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedNode.id)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-hazard/30 px-3 py-2 text-xs font-medium text-hazardText transition hover:bg-hazard/5"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  Delete
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted">
            No place selected. Click one on the map to rename it, change its type, or manage its
            connections.
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-muted">
        <span>
          {school.nodes.length} places · {school.edges.length} connections
        </span>
        <span className={storageStatus === "blocked" ? "font-medium text-hazardText" : ""}>
          {storageStatus === "blocked" ? "Not saved - storage blocked" : "Saved in this browser"}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onExport}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink"
        >
          <Download className="h-3.5 w-3.5" aria-hidden />
          Export JSON
        </button>
        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink focus-within:ring-2 focus-within:ring-route/40">
          <Upload className="h-3.5 w-3.5" aria-hidden />
          Import JSON
          <input
            type="file"
            accept=".json,application/json"
            onChange={(event) => void handleImportFile(event)}
            className="sr-only"
          />
        </label>
      </div>

      {importMessage ? (
        <p
          role={importMessage.tone === "error" ? "alert" : "status"}
          className={`mt-2 rounded-xl border px-3 py-2 text-xs font-medium ${
            importMessage.tone === "error"
              ? "border-hazard/30 bg-hazard/5 text-hazardText"
              : "border-route/30 bg-route/5 text-route"
          }`}
        >
          {importMessage.text}
        </p>
      ) : null}

      <div className="mt-2">
        {confirmReset ? (
          <button
            type="button"
            onClick={() => {
              onReset();
              setConfirmReset(false);
              setImportMessage(null);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-hazard px-3 py-2 text-xs font-medium text-white transition hover:bg-hazard/90"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            Really reset?
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            Reset to demo
          </button>
        )}
      </div>

      <PlaceQrDialog open={shareOpen} place={selectedNode} onClose={() => setShareOpen(false)} />
    </section>
  );
}
