import { describe, expect, it } from "vitest";
import { calculateNextMaintenanceDue, getMaintenanceDueState } from "./maintenancePlanning.js";

const now = new Date("2026-12-01T00:00:00.000Z");

describe("preventive maintenance planning", () => {
  it("classifies overdue, due-soon, and scheduled plans", () => {
    expect(getMaintenanceDueState({ nextDueAt: new Date("2026-11-30T23:59:00.000Z"), status: "active", now })).toBe("overdue");
    expect(getMaintenanceDueState({ nextDueAt: new Date("2026-12-05T00:00:00.000Z"), status: "active", now })).toBe("due_soon");
    expect(getMaintenanceDueState({ nextDueAt: new Date("2026-12-20T00:00:00.000Z"), status: "active", now })).toBe("scheduled");
  });

  it("keeps paused and retired plans out of due alert states", () => {
    expect(getMaintenanceDueState({ nextDueAt: new Date("2026-11-01T00:00:00.000Z"), status: "paused", now })).toBe("paused");
    expect(getMaintenanceDueState({ nextDueAt: new Date("2026-11-01T00:00:00.000Z"), status: "retired", now })).toBe("retired");
  });

  it("calculates the next cycle from the actual performed date", () => {
    expect(calculateNextMaintenanceDue(new Date("2026-12-01T00:00:00.000Z"), 30).toISOString()).toBe("2026-12-31T00:00:00.000Z");
  });
});
