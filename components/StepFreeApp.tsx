"use client";

import { Accessibility } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findRoute } from "@/lib/graph";
import {
  addPlace,
  connectPlaces,
  createPlace,
  defaultRouteEnds,
  downloadSchool,
  loadSchool,
  movePlace,
  removeConnection,
  removePlace,
  resetSchool,
  saveSchool,
  updatePlace,
  SCHOOL_STORAGE_KEY,
} from "@/lib/map-edits";
import { loadReports, REPORTS_STORAGE_KEY, saveReports, type SchoolReport } from "@/lib/reports";
import { parseRouteParams, toSearch } from "@/lib/url-state";
import type { EditMode, FloorLevel, NodeKind, School } from "@/lib/types";
import { InstallPrompt } from "./InstallPrompt";
import { MapEditorPanel } from "./MapEditorPanel";
import { OfflineIndicator } from "./OfflineIndicator";
import { ReportDialog } from "./ReportDialog";
import { RoutePanel, type QuickRoute } from "./RoutePanel";
import { SchoolMap } from "./SchoolMap";

export function StepFreeApp({ school: initialSchool }: { school: School }) {
  const [school, setSchool] = useState<School>(initialSchool);
  const [schoolLoaded, setSchoolLoaded] = useState(false);
  const [storageStatus, setStorageStatus] = useState<"saved" | "blocked">("saved");
  const skipNextSave = useRef(false);

  const [fromId, setFromId] = useState(() => defaultRouteEnds(initialSchool).fromId);
  const [toId, setToId] = useState(() => defaultRouteEnds(initialSchool).toId);
  const [avoidStairs, setAvoidStairs] = useState(true);
  const [elevatorOut, setElevatorOut] = useState(false);
  const [activeFloor, setActiveFloor] = useState<FloorLevel>(
    () => initialSchool.nodes.find((node) => node.id === defaultRouteEnds(initialSchool).fromId)?.floor ?? 1,
  );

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
  const elevatorEdgeIds = useMemo(
    () => school.edges.filter((edge) => edge.kind === "elevator").map((edge) => edge.id),
    [school],
  );
  // Each elevator is drawn once per floor, so distinct labels tell the elevators apart.
  const elevatorLabels = useMemo(
    () => [
      ...new Set(
        school.nodes
          .filter((node) => node.kind === "elevator")
          .map((node) => node.label.trim())
          .filter(Boolean),
      ),
    ],
    [school],
  );
  const selectedNode = useMemo(
    () => school.nodes.find((node) => node.id === selectedNodeId) ?? null,
    [school, selectedNodeId],
  );

  const quickRoutes = useMemo<QuickRoute[]>(() => {
    const ids = new Set(school.nodes.map((node) => node.id));
    return [
      {
        id: "cross-floor",
        label: "Cross-floor demo",
        fromId: "f1-lab",
        toId: "f2-211",
        avoidStairs: true,
        elevatorOut: false,
      },
      {
        id: "elevator-outage",
        label: "Elevator outage",
        fromId: "f1-lab",
        toId: "f2-211",
        avoidStairs: true,
        elevatorOut: true,
      },
      {
        id: "same-floor",
        label: "Same floor",
        fromId: "f1-office",
        toId: "f1-library",
        avoidStairs: true,
        elevatorOut: false,
      },
    ].filter((preset) => ids.has(preset.fromId) && ids.has(preset.toId));
  }, [school]);

  // Restore the edited school from this browser, if one was saved.
  useEffect(() => {
    const stored = loadSchool(initialSchool);
    setSchool(stored);
    const ends = defaultRouteEnds(stored);
    let nextFrom = ends.fromId;
    let nextTo = ends.toId;
    let nextFloor =
      stored.nodes.find((node) => node.id === ends.fromId)?.floor ?? 1;

    // A shared link wins over the defaults.
    const shared = parseRouteParams(window.location.search);
    if (shared.from && stored.nodes.some((node) => node.id === shared.from)) nextFrom = shared.from;
    if (shared.to && stored.nodes.some((node) => node.id === shared.to)) nextTo = shared.to;
    if (shared.stairs === false) setAvoidStairs(false);
    if (shared.elevatorOut) setElevatorOut(true);
    if (shared.floor) nextFloor = shared.floor;

    setFromId(nextFrom);
    setToId(nextTo);
    setActiveFloor(nextFloor);
    setSchoolLoaded(true);
  }, [initialSchool]);

  // Keep the address bar shareable.
  useEffect(() => {
    if (!schoolLoaded) return;
    const search = toSearch({
      from: fromId,
      to: toId,
      stairs: avoidStairs,
      elevatorOut,
      floor: activeFloor,
    });
    const url = `${window.location.pathname}${search ? `?${search}` : ""}`;
    window.history.replaceState(null, "", url);
  }, [schoolLoaded, fromId, toId, avoidStairs, elevatorOut, activeFloor]);

  useEffect(() => {
    if (!schoolLoaded) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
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

  // Drop reports that point at places that no longer exist (deleted or reset).
  useEffect(() => {
    const valid = new Set(school.nodes.map((node) => node.id));
    setReports((current) => {
      if (!current) return current;
      const next = current.filter((report) => valid.has(report.nodeId));
      return next.length === current.length ? current : next;
    });
  }, [school]);

  // Keep open tabs in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === REPORTS_STORAGE_KEY || event.key === null) setReports(loadReports());
      if (event.key === SCHOOL_STORAGE_KEY || event.key === null) {
        const stored = loadSchool(initialSchool);
        setSchool(stored);
        const ends = defaultRouteEnds(stored);
        setFromId(ends.fromId);
        setToId(ends.toId);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [initialSchool]);

  const activeReports = useMemo(() => reports ?? [], [reports]);

  const route = useMemo(
    () =>
      findRoute(school, fromId, toId, {
        avoidStairs,
        closedEdgeIds: elevatorOut ? elevatorEdgeIds : [],
        closedNodeIds: activeReports.map((report) => report.nodeId),
      }),
    [school, fromId, toId, avoidStairs, elevatorOut, elevatorEdgeIds, activeReports],
  );

  const swap = useCallback(() => {
    setFromId(toId);
    setToId(fromId);
    const node = school.nodes.find((place) => place.id === toId);
    if (node) setActiveFloor(node.floor);
  }, [fromId, toId, school]);

  const applyQuickRoute = useCallback(
    (preset: QuickRoute) => {
      const fromNode = school.nodes.find((node) => node.id === preset.fromId);
      const toNode = school.nodes.find((node) => node.id === preset.toId);
      if (!fromNode || !toNode) return;
      setFromId(preset.fromId);
      setToId(preset.toId);
      setAvoidStairs(preset.avoidStairs);
      setElevatorOut(preset.elevatorOut);
      setActiveFloor(fromNode.floor);
    },
    [school],
  );

  const openReport = useCallback(() => setReportOpen(true), []);
  const closeReport = useCallback(() => setReportOpen(false), []);

  function handleFromChange(id: string) {
    setFromId(id);
    const node = school.nodes.find((place) => place.id === id);
    if (node) setActiveFloor(node.floor);
  }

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
    let next = updatePlace(school, id, { kind });
    const node = next.nodes.find((place) => place.id === id);
    if (node && node.kind !== "elevator" && node.kind !== "stairs") {
      // A place that is no longer an elevator or stairwell cannot bridge floors.
      next = {
        ...next,
        edges: next.edges.filter((edge) => {
          if (edge.from !== id && edge.to !== id) return true;
          const otherId = edge.from === id ? edge.to : edge.from;
          const other = next.nodes.find((place) => place.id === otherId);
          return !other || other.floor === node.floor;
        }),
      };
    }
    setSchool(next);
    if ((fromId === id || toId === id) && node?.kind === "hallway") {
      const ends = defaultRouteEnds(next);
      setFromId(ends.fromId);
      setToId(ends.toId);
    }
  }

  function handleDeleteNode(id: string) {
    const next = removePlace(school, id);
    setSchool(next);
    setSelectedNodeId(null);
    setConnectFromId((current) => (current === id ? null : current));
    if (fromId === id || toId === id) {
      const ends = defaultRouteEnds(next);
      setFromId(ends.fromId);
      setToId(ends.toId);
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
    skipNextSave.current = school !== initialSchool;
    setSchool(initialSchool);
    resetSchool();
    setSelectedNodeId(null);
    setConnectFromId(null);
    setConnectError(null);
    const ends = defaultRouteEnds(initialSchool);
    setFromId(ends.fromId);
    setToId(ends.toId);
  }

  function handleExport() {
    downloadSchool(school);
  }

  function handleImportSchool(imported: School) {
    setSchool(imported);
    const ends = defaultRouteEnds(imported);
    setFromId(ends.fromId);
    setToId(ends.toId);
    setSelectedNodeId(null);
    setConnectFromId(null);
    setConnectError(null);
    const fromNode = imported.nodes.find((node) => node.id === ends.fromId);
    if (fromNode) setActiveFloor(fromNode.floor);
  }

  return (
    <div className="sheet min-h-screen">
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-paper">
            <Accessibility className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="font-display text-2xl font-semibold leading-none tracking-tight">StepFree</p>
            <p className="mt-1 text-xs text-muted">Accessible routes inside your school</p>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <OfflineIndicator />
          <InstallPrompt />
          <span className="hidden rounded-full border border-line bg-card px-3 py-1.5 text-xs text-muted sm:block">
            {school.name}
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl items-start gap-5 px-5 pb-10 sm:px-8 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className="order-2 min-w-0 lg:order-1">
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
              onImportSchool={handleImportSchool}
            />
          ) : (
            <RoutePanel
              school={school}
              places={places}
              fromId={fromId}
              toId={toId}
              onFromChange={handleFromChange}
              onToChange={setToId}
              onSwap={swap}
              avoidStairs={avoidStairs}
              onAvoidStairsChange={setAvoidStairs}
              elevatorOut={elevatorOut}
              onElevatorOutChange={setElevatorOut}
              route={route}
              onShowStairsRoute={() => setAvoidStairs(false)}
              quickRoutes={quickRoutes}
              onApplyQuickRoute={applyQuickRoute}
              reports={activeReports}
              onOpenReport={openReport}
              onRemoveReport={removeReport}
              storageBlocked={reportsBlocked}
              elevatorName={elevatorLabels[0] ?? "Elevator"}
              elevatorCount={elevatorLabels.length}
            />
          )}
        </div>

        <div className="order-1 min-w-0 lg:order-2">
          <SchoolMap
            school={school}
            activeFloor={activeFloor}
            onFloorChange={setActiveFloor}
            route={route}
            fromId={fromId}
            toId={toId}
            reportNodeIds={activeReports.map((report) => report.nodeId)}
            elevatorOut={elevatorOut}
            editing={editing}
            editMode={editMode}
            selectedNodeId={selectedNodeId}
            connectFromId={connectFromId}
            onToggleEdit={toggleEdit}
            onMapClick={handleMapClick}
            onBackgroundClick={() => setSelectedNodeId(null)}
            onNodeClick={handleNodeClick}
            onNodeMove={handleNodeMove}
          />
        </div>
      </main>

      <footer className="mx-auto max-w-7xl px-5 pb-8 text-xs text-muted sm:px-8">
        Built for Cosmo Hacks 2026. Cedar Grove High School is a fictional demo school.
      </footer>

      <ReportDialog open={reportOpen} places={places} onClose={closeReport} onAdd={addReport} />
    </div>
  );
}
