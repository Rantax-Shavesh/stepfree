export type ReportKind = "elevator" | "ramp" | "entrance" | "restroom" | "other";

export interface SchoolReport {
  id: string;
  nodeId: string;
  kind: ReportKind;
  note: string;
  createdAt: string;
  photo?: string;
}

export const REPORTS_STORAGE_KEY = "stepfree.reports.v1";

export const reportKindLabels: Record<ReportKind, string> = {
  elevator: "Elevator out",
  ramp: "Ramp blocked",
  entrance: "Entrance closed",
  restroom: "Restroom closed",
  other: "Other issue",
};

function isReport(value: unknown): value is SchoolReport {
  if (!value || typeof value !== "object") return false;
  const report = value as Record<string, unknown>;
  return (
    typeof report.id === "string" &&
    typeof report.nodeId === "string" &&
    typeof report.kind === "string" &&
    report.kind in reportKindLabels &&
    typeof report.note === "string" &&
    typeof report.createdAt === "string" &&
    (report.photo === undefined ||
      (typeof report.photo === "string" && report.photo.startsWith("data:image/")))
  );
}

export function loadReports(): SchoolReport[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isReport);
  } catch {
    return [];
  }
}

/** Returns false when the browser refuses to store (quota full or storage blocked). */
export function saveReports(reports: SchoolReport[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports));
    return true;
  } catch {
    return false;
  }
}

export function createReport(input: {
  nodeId: string;
  kind: ReportKind;
  note: string;
  photo?: string;
}): SchoolReport {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `r-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return {
    id,
    nodeId: input.nodeId,
    kind: input.kind,
    note: input.note.trim(),
    createdAt: new Date().toISOString(),
    photo: input.photo,
  };
}

/** Downscale a photo to a small JPEG data URL so it fits in localStorage. */
export async function fileToDataUrl(file: File): Promise<string> {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Image is larger than 10 MB");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const max = 640;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not supported");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    bitmap.close();
  }
}
