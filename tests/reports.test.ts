import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createReport,
  loadReports,
  REPORTS_STORAGE_KEY,
  saveReports,
} from "../lib/reports";

function mockStorage() {
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  vi.stubGlobal("window", { localStorage });
  return { store, localStorage };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("report storage", () => {
  it("round-trips reports", () => {
    mockStorage();
    const report = createReport({ nodeId: "f1-elevator", kind: "elevator", note: "door stuck" });
    expect(saveReports([report])).toBe(true);
    expect(loadReports()).toEqual([report]);
  });

  it("returns [] for invalid JSON or non-arrays", () => {
    const { store } = mockStorage();
    store.set(REPORTS_STORAGE_KEY, "{not json");
    expect(loadReports()).toEqual([]);
    store.set(REPORTS_STORAGE_KEY, JSON.stringify({}));
    expect(loadReports()).toEqual([]);
  });

  it("drops entries with an unknown kind or a bad photo", () => {
    const { store } = mockStorage();
    const good = createReport({ nodeId: "f1-elevator", kind: "elevator", note: "" });
    store.set(
      REPORTS_STORAGE_KEY,
      JSON.stringify([
        good,
        { ...good, id: "bad-kind", kind: "explosion" },
        { ...good, id: "bad-photo", photo: "javascript:alert(1)" },
      ]),
    );
    expect(loadReports().map((report) => report.id)).toEqual([good.id]);
  });

  it("reports failure when storage throws", () => {
    mockStorage();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error("quota");
        },
      },
    });
    expect(saveReports([])).toBe(false);
  });
});

describe("createReport", () => {
  it("trims the note and fills id and timestamp", () => {
    const report = createReport({ nodeId: "f1-elevator", kind: "elevator", note: "  door stuck  " });
    expect(report.note).toBe("door stuck");
    expect(report.id.length).toBeGreaterThan(0);
    expect(Number.isNaN(Date.parse(report.createdAt))).toBe(false);
  });

  it("generates unique ids", () => {
    const a = createReport({ nodeId: "f1-elevator", kind: "elevator", note: "" });
    const b = createReport({ nodeId: "f1-elevator", kind: "elevator", note: "" });
    expect(a.id).not.toBe(b.id);
  });
});
