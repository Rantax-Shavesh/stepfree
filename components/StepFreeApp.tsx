"use client";

import { Accessibility } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { findRoute } from "@/lib/graph";
import {
  addPlace,
  connectPlaces,
  createPlace,
  downloadSchool,
  loadSchool,
  movePlace,
  removeConnection,
  removePlace,
  resetSchool,
  saveSchool,
  updatePlace,
} from "@/lib/map-edits";
import { loadReports, REPORTS_STORAGE_KEY, saveReports, type SchoolReport } from "@/lib/reports";
import type { EditMode, FloorLevel, NodeKind, School } from "@/lib/types";
import { MapEditorPanel } from "./MapEditorPanel";
import { ReportDialog } from "./ReportDialog";
import { RoutePanel } from "./RoutePanel";
import { SchoolMap } from "./SchoolMap";

/** Pick a sensible demo pair from whatever school data is loaded. */
function deriveDefaults(school: School): { fromId: string; toId: string } {
  const places = school.nodes.filter((node) => node.kind !== "hallway");
  const firstFloor = school.floors[0]?.level ?? 1;
  const from =
    places.find((place) => place.floor === firstFloor && place.kind === "room") ??
    places[0] ??
    school.nodes[0];
  const to =
    places.find((place) => place.floor !== from.floor && place.kind === "room") ??
    places.find((place) => place.id !== from.id) ??
    from;
  return { fromId: from.id, toId: to.id };
}

export function StepFreeApp({ school: initialSchool }: { school: School }) {
  const [school, setSchool] = useState<School>(initialSchool);
  const [schoolLoaded, setSchoolLoaded] = useState(false);
  const [storageStatus, setStorageStatus] = useState<"saved" | "blocked">("saved");

  const [fromId, setFromId] = useState(() => deriveDefaults(initialSchool).fromId);
  const [toId, setToId] = useState(() => deriveDefaults(initialSchool).toId);
  const [avoidStairs, setAvoidStairs] = useState(true);
  const [elevatorOut, setElevatorOut] = useState(false);
  const [activeFloor, setActiveFloor] = useState<FloorLevel>(1);

  const [reports, setReports] = useState<SchoolReport[] | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportsBlocked, setReportsBlocked] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editMode, setEditMode] = useState<EditMode>("select");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  const places = useMemo(
    () => school.nodes.filter((node) => node.kind !== "hallway"),
    [school],
  );
  const elevatorEdgeId = useMemo(
    () => school.edges.find((edge) => edge.kind === "elevator")?.id,
    [school],
  );
  const selectedNode = useMemo(
    () => school.nodes.find((node) => node.id === selectedNodeId) ?? null,
    [school, selectedNodeId],
  );

  // Restore the edited school from this browser, if one was saved.
  useEffect(() => {
    const stored = loadSchool(initialSchool);
    setSchool(stored);
    const next = deriveDefaults(stored);
    setFromId(next.fromId);
    setToId(next.toId);
    setSchoolLoaded(true);
  }, [initialSchool]);

  useEffect(() => {
    if (!schoolLoaded) return;
    setStorageStatus(saveSchool(school) ? "saved" : "blocked");
  }, [school, schoolLoaded]);

  // Reports
  useEffect(() => {
    setReports(loadReports());
  }, []);

  useEffect(() => {
    if (!reports) return;
    setReportsBlocked(!saveReports(reports));
  }, [reports]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === REPORTS_STORAGE_KEY || event.key === null) setReports(loadReports());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const activeReports = useMemo(() => reports ?? [], [reports]);

  const route = useMemo(
    () =>
      findRoute(school, fromId, toId, {
        avoidStairs,
        closedEdgeIds: elevatorOut && elevatorEdgeId ? [elevatorEdgeId] : [],
        closedNodeIds: activeReports.map((report) => report.nodeId),
      }),
    [school, fromId, toId, avoidStairs, elevatorOut, elevatorEdgeId, activeReports],
  );

  useEffect(() => {
    const from = school.nodes.find((node) => node.id === fromId);
    if (from) setActiveFloor(from.floor);
  }, [fromId, school]);

  const swap = useCallback(() => {
    setFromId(toId);
    setToId(fromId);
  }, [fromId, toId]);

  const openReport = useCallback(() => setReportOpen(true), []);
  const closeReport = useCallback(() => setReportOpen(false), []);

  function addReport(report: SchoolReport) {
    setReports((current) => [...(current ?? []), report]);
  }

  function removeReport(id: string) {
    setReports((current) => (current ?? []).filter((report) => report.id !== id));
  }

  function toggleEdit() {
    setEditing((current) => !current);
    setEditMode("select");
    setSelectedNodeId(null);
    setConnectFromId(null);
    setConnectError(null);
  }

  function handleMapClick(point: { x: number; y: number }) {
    const node = createPlace({
      floor: activeFloor,
      kind: "room",
      label: `New place ${school.nodes.length + 1}`,
      x: point.x,
      y: point.y,
    });
    setSchool((current) => addPlace(current, node));
    setSelectedNodeId(node.id);
    setEditMode("select");
  }

  function handleNodeClick(nodeId: string) {
    if (editMode !== "connect") {
      setSelectedNodeId(nodeId);
      return;
    }
    if (!connectFromId) {
      setConnectFromId(nodeId);
      setConnectError(null);
      return;
    }
    if (connectFromId === nodeId) {
      setConnectFromId(null);
      return;
    }
    const result = connectPlaces(school, connectFromId, nodeId);
    setSchool(result.school);
    setConnectError(result.error ?? null);
    setConnectFromId(null);
  }

  function handleNodeMove(nodeId: string, point: { x: number; y: number }) {
    setSchool((current) => movePlace(current, nodeId, point.x, point.y));
  }

  function handleRename(id: string, label: string) {
    setSchool((current) => updatePlace(current, id, { label }));
  }

  function handleKindChange(id: string, kind: NodeKind) {
    setSchool((current) => updatePlace(current, id, { kind }));
  }

  function handleDeleteNode(id: string) {
    const next = removePlace(school, id);
    setSchool(next);
    setSelectedNodeId(null);
    setConnectFromId((current) => (current === id ? null : current));
    setReports((current) =>
      current ? current.filter((report) => report.nodeId !== id) : current,
    );
    if (fromId === id || toId === id) {
      const nextDefaults = deriveDefaults(next);
      setFromId(nextDefaults.fromId);
      setToId(nextDefaults.toId);
    }
  }

  function handleDeleteEdge(id: string) {
    setSchool((current) => removeConnection(current, id));
  }

  function handleEditModeChange(mode: EditMode) {
    setEditMode(mode);
    setConnectError(null);
    if (mode !== "connect") setConnectFromId(null);
  }

  function handleReset() {
    setSchool(initialSchool);
    resetSchool();
    setSelectedNodeId(null);
    setConnectFromId(null);
    setConnectError(null);
    const next = deriveDefaults(initialSchool);
    setFromId(next.fromId);
    setToId(next.toId);
  }

  function handleExport() {
    downloadSchool(school);
  }

  return (
    <div className="sheet min-h-screen">
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-paper">
            <Accessibility className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="font-display text-2xl font-semibold leading-none tracking-tight">StepFree</p>
            <p className="mt-1 text-xs text-muted">Accessible routes inside your school</p>
          </div>
        </div>
        <span className="hidden rounded-full border border-line bg-card px-3 py-1.5 text-xs text-muted sm:block">
          {school.name}
        </span>
      </header>

      <main className="mx-auto grid max-w-7xl items-start gap-5 px-5 pb-10 sm:px-8 lg:grid-cols-[380px_minmax(0,1fr)]">
        {editing ? (
          <MapEditorPanel
            school={school}
            editMode={editMode}
            onEditModeChange={handleEditModeChange}
            selectedNode={selectedNode}
            connectFromId={connectFromId}
            connectError={connectError}
            storageStatus={storageStatus}
            onRename={handleRename}
            onKindChange={handleKindChange}
            onDeleteNode={handleDeleteNode}
            onDeleteEdge={handleDeleteEdge}
            onCancelConnect={() => setConnectFromId(null)}
            onReset={handleReset}
            onExport={handleExport}
          />
        ) : (
          <RoutePanel
            school={school}
            places={places}
            fromId={fromId}
            toId={toId}
            onFromChange={setFromId}
            onToChange={setToId}
            onSwap={swap}
            avoidStairs={avoidStairs}
            onAvoidStairsChange={setAvoidStairs}
            elevatorOut={elevatorOut}
            onElevatorOutChange={setElevatorOut}
            route={route}
            onShowStairsRoute={() => setAvoidStairs(false)}
            reports={activeReports}
            onOpenReport={openReport}
            onRemoveReport={removeReport}
            storageBlocked={reportsBlocked}
          />
        )}

        <SchoolMap
          school={school}
          activeFloor={activeFloor}
          onFloorChange={setActiveFloor}
          route={route}
          fromId={fromId}
          toId={toId}
          reportNodeIds={activeReports.map((report) => report.nodeId)}
          editing={editing}
          editMode={editMode}
          selectedNodeId={selectedNodeId}
          connectFromId={connectFromId}
          onToggleEdit={toggleEdit}
          onMapClick={handleMapClick}
          onNodeClick={handleNodeClick}
          onNodeMove={handleNodeMove}
        />
      </main>

      <footer className="mx-auto max-w-7xl px-5 pb-8 text-xs text-muted sm:px-8">
        Built for Cosmo Hacks 2026. Cedar Grove High School is a fictional demo school.
      </footer>

      <ReportDialog open={reportOpen} places={places} onClose={closeReport} onAdd={addReport} />
    </div>
  );
}
