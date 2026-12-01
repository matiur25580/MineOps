import { describe, expect, it } from "vitest";
import { calculateShiftMetrics } from "./productionIntelligence.js";
describe("production shift intelligence", () => {
  it("calculates shift throughput and equipment utilization from recorded hours", () => {
    expect(calculateShiftMetrics({ startedAt: new Date("2026-12-01T00:00:00Z"), endedAt: new Date("2026-12-01T12:00:00Z"), tonnesProduced: 600, operatingHours: 8, idleHours: 2, downtimeHours: 2 })).toEqual({ durationHours: 12, tonnesPerShiftHour: 50, equipmentTrackedHours: 12, utilizationPercent: 66.67 });
  });
  it("returns zero throughput and utilization when there is no measured duration", () => {
    expect(calculateShiftMetrics({ startedAt: new Date("2026-12-01T00:00:00Z"), endedAt: new Date("2026-12-01T00:00:00Z"), tonnesProduced: 100, operatingHours: 0, idleHours: 0, downtimeHours: 0 }).tonnesPerShiftHour).toBe(0);
  });
});
