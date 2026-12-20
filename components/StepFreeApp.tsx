"use client";

import { Accessibility } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { findRoute } from "@/lib/graph";
import { loadReports, REPORTS_STORAGE_KEY, saveReports, type SchoolReport } from "@/lib/reports";
import type { FloorLevel, School } from "@/lib/types";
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

export function StepFreeApp({ school }: { school: School }) {
  const places = useMemo(
    () => school.nodes.filter((node) => node.kind !== "hallway"),
    [school],
  );
  const defaults = useMemo(() => deriveDefaults(school), [school]);
  const elevatorEdgeId = useMemo(
    () => school.edges.find((edge) => edge.kind === "elevator")?.id,
    [school],
  );

  const [fromId, setFromId] = useState(defaults.fromId);
  const [toId, setToId] = useState(defaults.toId);
  const [avoidStairs, setAvoidStairs] = useState(true);
  const [elevatorOut, setElevatorOut] = useState(false);
  const [activeFloor, setActiveFloor] = useState<FloorLevel>(1);
  const [reports, setReports] = useState<SchoolReport[] | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);

  useEffect(() => {
    setReports(loadReports());
  }, []);

  useEffect(() => {
    if (!reports) return;
    setStorageBlocked(!saveReports(reports));
  }, [reports]);

  // Keep two open tabs in sync.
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
          storageBlocked={storageBlocked}
        />
        <SchoolMap
          school={school}
          activeFloor={activeFloor}
          onFloorChange={setActiveFloor}
          route={route}
          fromId={fromId}
          toId={toId}
          reportNodeIds={activeReports.map((report) => report.nodeId)}
        />
      </main>

      <footer className="mx-auto max-w-7xl px-5 pb-8 text-xs text-muted sm:px-8">
        Built for Cosmo Hacks 2026. Cedar Grove High School is a fictional demo school.
      </footer>

      <ReportDialog open={reportOpen} places={places} onClose={closeReport} onAdd={addReport} />
    </div>
  );
}
