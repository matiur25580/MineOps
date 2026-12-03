import { describe, expect, it } from "vitest";
import { canAcknowledgeHandover, isOpenCorrectiveAction, isUnresolvedHazard, isValidShiftWindow } from "./shiftHandoverPolicy.js";

describe("shift handover policy", () => {
  it("accepts only positive shift windows up to 24 hours", () => {
    const start = new Date("2026-12-03T06:00:00.000Z");
    expect(isValidShiftWindow(start, new Date("2026-12-03T18:00:00.000Z"))).toBe(true);
    expect(isValidShiftWindow(start, start)).toBe(false);
    expect(isValidShiftWindow(start, new Date("2026-12-04T07:00:00.000Z"))).toBe(false);
  });

  it("restricts acknowledgement to the designated incoming supervisor", () => {
    expect(canAcknowledgeHandover("incoming-1", "incoming-1")).toBe(true);
    expect(canAcknowledgeHandover("incoming-1", "outgoing-1")).toBe(false);
  });

  it("classifies unresolved hazards and active corrective actions", () => {
    expect(isUnresolvedHazard("open")).toBe(true);
    expect(isUnresolvedHazard("closed")).toBe(false);
    expect(isOpenCorrectiveAction("pending_verification")).toBe(true);
    expect(isOpenCorrectiveAction("verified")).toBe(false);
  });
});
