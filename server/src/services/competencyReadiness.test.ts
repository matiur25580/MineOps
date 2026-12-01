import { describe, expect, it } from "vitest";
import { evaluateWorkerReadiness, isCompetencyCurrent } from "./competencyReadiness.js";
const now = new Date("2026-12-01T00:00:00Z");
describe("worker competency readiness", () => {
  it("requires current, passing and active competency evidence", () => {
    const item = { competencyCode: "EXCAVATOR", status: "active" as const, assessmentScore: 90, passingScore: 80, expiresAt: new Date("2027-01-01T00:00:00Z") };
    expect(isCompetencyCurrent(item, now)).toBe(true);
    expect(isCompetencyCurrent({ ...item, expiresAt: now }, now)).toBe(false);
    expect(isCompetencyCurrent({ ...item, status: "suspended" }, now)).toBe(false);
    expect(isCompetencyCurrent({ ...item, assessmentScore: 60 }, now)).toBe(false);
  });
  it("returns missing codes for a worker with expired or insufficient records", () => {
    const result = evaluateWorkerReadiness(["EXCAVATOR", "CONFINED_SPACE"], [{ competencyCode: "EXCAVATOR", status: "active", assessmentScore: 90, passingScore: 80, expiresAt: new Date("2027-01-01T00:00:00Z") }, { competencyCode: "CONFINED_SPACE", status: "active", assessmentScore: 70, passingScore: 80, expiresAt: new Date("2027-01-01T00:00:00Z") }], now);
    expect(result).toEqual({ eligible: false, requiredCount: 2, currentCount: 1, missingCodes: ["CONFINED_SPACE"] });
  });
});
