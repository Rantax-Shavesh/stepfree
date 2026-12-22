"use client";

import { Accessibility } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BASE_PATH } from "@/lib/base-path";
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
import { parseRouteParams, toSearch, type RouteParams } from "@/lib/url-state";
import type { EditMode, FloorLevel, NodeKind, School } from "@/lib/types";
import { InstallPrompt } from "./InstallPrompt";
import { MapEditorPanel } from "./MapEditorPanel";
import { OfflineIndicator } from "./OfflineIndicator";
import { ReportDialog } from "./ReportDialog";
import { RoutePanel, type ElevatorControl, type QuickRoute } from "./RoutePanel";
import { SchoolMap } from "./SchoolMap";

interface ElevatorShaft {
  /** Stable identity: the elevator node at the root of the shaft's component. */
  id: string;
  label: string;
  nodeIds: string[];
  /** Cross-floor elevator edges: the only edges an outage closes. */
  edgeIds: string[];
}

/**
 * Groups elevator nodes into shafts by the cross-floor edges that connect
 * them, so two elevators that happen to share a label stay separate.
 */
function groupElevatorShafts(school: School): ElevatorShaft[] {
  const elevatorNodes = school.nodes.filter((node) => node.kind === "elevator");
  if (elevatorNodes.length === 0) return [];
  const nodeById = new Map(elevatorNodes.map((node) => [node.id, node]));
  const elevatorEdges = school.edges.filter(
    (edge) => edge.kind === "elevator" && nodeById.has(edge.from) && nodeById.has(edge.to),
  );

  // Union-find over the elevator nodes, joined by their cross-floor edges.
  const parent = new Map(elevatorNodes.map((node) => [node.id, node.id]));
  const findRoot = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root)!;
    while (parent.get(id) !== root) {
      const next = parent.get(id)!;
      parent.set(id, root);
      id = next;
    }
    return root;
  };
  for (const edge of elevatorEdges) {
    const a = findRoot(edge.from);
    const b = findRoot(edge.to);
    if (a !== b) parent.set(b, a);
  }

  const groups = new Map<string, { nodeIds: string[]; edgeIds: string[] }>();
  for (const node of elevatorNodes) {
    const root = findRoot(node.id);
    const group = groups.get(root) ?? { nodeIds: [], edgeIds: [] };
    group.nodeIds.push(node.id);
    groups.set(root, group);
  }
  for (const edge of elevatorEdges) {
    groups.get(findRoot(edge.from))?.edgeIds.push(edge.id);
  }

  const shafts = [...groups.entries()]
    .filter(([, group]) => group.edgeIds.length > 0)
    .map(([root, group]) => {
      const label = nodeById.get(group.nodeIds[0])?.label.trim() || "Elevator";
      const floors = [
        ...new Set(
          group.nodeIds
            .map((id) => nodeById.get(id)?.floor)
            .filter((floor): floor is FloorLevel => floor !== undefined),
        ),
      ].sort((a, b) => a - b);
      return { id: root, label, floors, nodeIds: group.nodeIds, edgeIds: group.edgeIds };
    });

  const labelCounts = new Map<string, number>();
  for (const shaft of shafts) {
    labelCounts.set(shaft.label, (labelCounts.get(shaft.label) ?? 0) + 1);
  }
  return shafts.map(({ floors, ...shaft }) => ({
    ...shaft,
    // Two shafts can share a label; keep their toggles distinguishable.
    label:
      (labelCounts.get(shaft.label) ?? 0) > 1
        ? `${shaft.label} (Floors ${floors.join(", ")})`
        : shaft.label,
  }));
}

/**
 * Keeps only outage ids that still exist in the school, expanding legacy
 * elevator node ids (old share links) to the shaft's cross-floor edge ids.
 */
function normalizeOutageIds(school: School, ids: string[]): string[] {
  if (ids.length === 0) return [];
  const requested = new Set(ids);
  const normalized: string[] = [];
  for (const shaft of groupElevatorShafts(school)) {
    if (
      shaft.edgeIds.some((id) => requested.has(id)) ||
      shaft.nodeIds.some((id) => requested.has(id))
    ) {
      normalized.push(...shaft.edgeIds);
    }
  }
  return normalized;
}

export function StepFreeApp({ school: initialSchool }: { school: School }) {
  const [school, setSchool] = useState<School>(initialSchool);
  const [schoolLoaded, setSchoolLoaded] = useState(false);
  const [storageStatus, setStorageStatus] = useState<"saved" | "blocked">("saved");
  const skipNextSave = useRef(false);

  const [fromId, setFromId] = useState(() => defaultRouteEnds(initialSchool).fromId);
  const [toId, setToId] = useState(() => defaultRouteEnds(initialSchool).toId);
  const [avoidStairs, setAvoidStairs] = useState(true);
  const [outElevatorEdgeIds, setOutElevatorEdgeIds] = useState<string[]>([]);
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
  // Elevators are grouped into shafts, and outages are stored by the
  // cross-floor edge ids that routing closes. Renaming a shaft or re-importing
  // the school can no longer silently reopen it, and duplicate labels stay
  // separate toggles.
  const elevators = useMemo(() => groupElevatorShafts(school), [school]);
  const outElevatorIdSet = useMemo(() => new Set(outElevatorEdgeIds), [outElevatorEdgeIds]);
  const elevatorOut = useCallback(
    (elevator: ElevatorShaft) => elevator.edgeIds.every((id) => outElevatorIdSet.has(id)),
    [outElevatorIdSet],
  );
  const allElevatorsOut =
    elevators.length > 0 && elevators.every((elevator) => elevatorOut(elevator));
  const closedElevatorNodeIds = useMemo(
    () =>
      elevators
        .filter((elevator) => elevatorOut(elevator))
        .flatMap((elevator) => elevator.nodeIds),
    [elevators, elevatorOut],
  );
  const elevatorControls = useMemo<ElevatorControl[]>(
    () =>
      elevators.map((elevator) => ({
        label: elevator.label,
        out: elevatorOut(elevator),
        onChange: (out: boolean) => {
          setOutElevatorEdgeIds((current) => {
            const next = new Set(current);
            for (const id of elevator.edgeIds) {
              if (out) next.add(id);
              else next.delete(id);
            }
            // Keep the order canonical so share links are stable.
            return elevators
              .flatMap((item) => item.edgeIds)
              .filter((id) => next.has(id));
          });
        },
      })),
    [elevators, elevatorOut],
  );
  const selectedNode = useMemo(
    () => school.nodes.find((node) => node.id === selectedNodeId) ?? null,
    [school, selectedNodeId],
  );

  // The outage preset closes exactly the elevator edges the demo route uses,
  // so applying it visibly reroutes through the other elevator.
  const demoElevatorEdgeIds = useMemo(() => {
    const demoRoute = findRoute(school, "f1-lab", "f2-211", { avoidStairs: true });
    if (!demoRoute) return [];
    const used: string[] = [];
    for (let index = 0; index < demoRoute.path.length - 1; index += 1) {
      const from = demoRoute.path[index].id;
      const to = demoRoute.path[index + 1].id;
      const edge = school.edges.find(
        (item) =>
          item.kind === "elevator" &&
          ((item.from === from && item.to === to) || (item.from === to && item.to === from)),
      );
      if (edge && !used.includes(edge.id)) used.push(edge.id);
    }
    return used;
  }, [school]);

  const quickRoutes = useMemo<QuickRoute[]>(() => {
    const ids = new Set(school.nodes.map((node) => node.id));
    return [
      {
        id: "cross-floor",
        label: "Cross-floor demo",
        fromId: "f1-lab",
        toId: "f2-211",
        avoidStairs: true,
        elevatorsOut: [],
      },
      {
        id: "elevator-outage",
        label: "Elevator outage",
        fromId: "f1-lab",
        toId: "f2-211",
        avoidStairs: true,
        // QuickRoute.elevatorsOut carries outage ids; by now those are the
        // elevator edge ids that routing closes.
        elevatorsOut: demoElevatorEdgeIds,
      },
      {
        id: "same-floor",
        label: "Same floor",
        fromId: "f1-office",
        toId: "f1-library",
        avoidStairs: true,
        elevatorsOut: [],
      },
    ].filter(
      (preset) =>
        ids.has(preset.fromId) &&
        ids.has(preset.toId) &&
        (preset.id !== "elevator-outage" || preset.elevatorsOut.length > 0),
    );
  }, [school, demoElevatorEdgeIds]);

  // Restore the edited school from this browser, if one was saved.
  useEffect(() => {
    const stored = loadSchool(initialSchool);
    setSchool(stored);
    const ends = defaultRouteEnds(stored);
    let nextFrom = ends.fromId;
    let nextTo = ends.toId;

    // A shared link wins over the defaults.
    const shared = parseRouteParams(window.location.search);
    if (shared.from && stored.nodes.some((node) => node.id === shared.from)) nextFrom = shared.from;
    if (shared.to && stored.nodes.some((node) => node.id === shared.to)) nextTo = shared.to;
    if (shared.stairs === false) setAvoidStairs(false);
    if (shared.elevatorOut) {
      setOutElevatorEdgeIds(
        normalizeOutageIds(
          stored,
          stored.edges.filter((edge) => edge.kind === "elevator").map((edge) => edge.id),
        ),
      );
    } else if (shared.elevatorsOut && shared.elevatorsOut.length > 0) {
      // New links carry edge ids; old ones carried elevator node ids.
      setOutElevatorEdgeIds(normalizeOutageIds(stored, shared.elevatorsOut));
    }
    // Derive the floor from the resolved start place (not the default), then
    // let an explicit floor in the link override it.
    let nextFloor = stored.nodes.find((node) => node.id === nextFrom)?.floor ?? 1;
    if (shared.floor) nextFloor = shared.floor;
    if (shared.edit) setEditing(true);

    setFromId(nextFrom);
    setToId(nextTo);
    setActiveFloor(nextFloor);
    setSchoolLoaded(true);
  }, [initialSchool]);

  // Keep the address bar shareable.
  const shareParams = useMemo<RouteParams>(
    () => ({
      from: fromId,
      to: toId,
      stairs: avoidStairs,
      // Keep the legacy all-out flag for old links; encode a partial outage by elevator edge ids.
      elevatorOut: allElevatorsOut,
      elevatorsOut: allElevatorsOut ? undefined : outElevatorEdgeIds,
      floor: activeFloor,
      edit: editing,
    }),
    [fromId, toId, avoidStairs, allElevatorsOut, outElevatorEdgeIds, activeFloor, editing],
  );

  useEffect(() => {
    if (!schoolLoaded) return;
    const search = toSearch(shareParams);
    const url = `${window.location.pathname}${search ? `?${search}` : ""}`;
    window.history.replaceState(null, "", url);
  }, [schoolLoaded, shareParams]);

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

  // Keep outage ids valid when the school changes: renames keep the edge id,
  // while deletes, imports and resets can drop edges that no longer exist.
  useEffect(() => {
    setOutElevatorEdgeIds((current) => {
      const next = normalizeOutageIds(school, current);
      return next.length === current.length && next.every((id, index) => id === current[index])
        ? current
        : next;
    });
  }, [school]);

  // Keep open tabs in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === REPORTS_STORAGE_KEY || event.key === null) setReports(loadReports());
      if (event.key === SCHOOL_STORAGE_KEY || event.key === null) {
        const stored = loadSchool(initialSchool);
        setSchool(stored);
        setOutElevatorEdgeIds((current) => normalizeOutageIds(stored, current));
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
        closedEdgeIds: outElevatorEdgeIds,
        closedNodeIds: activeReports.map((report) => report.nodeId),
      }),
    [school, fromId, toId, avoidStairs, outElevatorEdgeIds, activeReports],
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
      setOutElevatorEdgeIds(normalizeOutageIds(school, preset.elevatorsOut));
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
    setOutElevatorEdgeIds((current) => normalizeOutageIds(initialSchool, current));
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
    setOutElevatorEdgeIds((current) => normalizeOutageIds(imported, current));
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
              elevators={elevatorControls}
              route={route}
              onShowStairsRoute={() => setAvoidStairs(false)}
              quickRoutes={quickRoutes}
              onApplyQuickRoute={applyQuickRoute}
              reports={activeReports}
              onOpenReport={openReport}
              onRemoveReport={removeReport}
              storageBlocked={reportsBlocked}
              shareParams={shareParams}
              outageEdgeIds={outElevatorEdgeIds}
              dialogOpen={reportOpen}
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
            closedElevatorIds={closedElevatorNodeIds}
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

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-5 pb-8 text-xs text-muted sm:px-8">
        <p>Built for Cosmo Hacks 2026. Cedar Grove High School is a fictional demo school.</p>
        <a
          href={`${BASE_PATH}/accessibility`}
          className="rounded-md font-medium underline-offset-4 transition hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-route"
        >
          Accessibility
        </a>
      </footer>

      <ReportDialog open={reportOpen} places={places} onClose={closeReport} onAdd={addReport} />
    </div>
  );
}
