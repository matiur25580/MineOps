import { describe, expect, it } from "vitest";
import { calculateHaulageMetrics } from "./haulageIntelligence.js";

describe("calculateHaulageMetrics", () => {
  it("calculates approved cycle throughput and time measures", () => {
    const result = calculateHaulageMetrics([
      { loadedAt: new Date("2026-12-02T10:00:00Z"), arrivedAt: new Date("2026-12-02T10:20:00Z"), dumpedAt: new Date("2026-12-02T10:25:00Z"), queueMinutes: 4, payloadTonnes: 40 },
      { loadedAt: new Date("2026-12-02T11:00:00Z"), arrivedAt: new Date("2026-12-02T11:30:00Z"), dumpedAt: new Date("2026-12-02T11:40:00Z"), queueMinutes: 8, payloadTonnes: 50 }
    ]);
    expect(result).toEqual({ approvedCycles: 2, payloadTonnes: 90, averagePayloadTonnes: 45, averageLoadToArrivalMinutes: 25, averageQueueMinutes: 6, averageArrivalToDumpMinutes: 7.5, totalCycleMinutes: 65, tonnesPerCycleHour: 83.08 });
  });
  it("returns zero-safe metrics for an empty period", () => {
    expect(calculateHaulageMetrics([])).toEqual({ approvedCycles: 0, payloadTonnes: 0, averagePayloadTonnes: 0, averageLoadToArrivalMinutes: 0, averageQueueMinutes: 0, averageArrivalToDumpMinutes: 0, totalCycleMinutes: 0, tonnesPerCycleHour: 0 });
  });
});
