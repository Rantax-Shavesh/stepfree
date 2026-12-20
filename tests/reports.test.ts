import { describe, expect, it } from "vitest";
import { createReport } from "../lib/reports";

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
