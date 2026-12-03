import { describe, expect, it } from "vitest";
import { classifyHazardSla } from "./hazardSlaIntelligence.js";

const now = new Date("2026-12-03T12:00:00.000Z");
describe("MineOps M12 hazard response SLA intelligence", () => {
  it("marks an unresolved hazard overdue after its response deadline", () => {
    expect(classifyHazardSla({ severity: "critical", status: "open", dueAt: new Date("2026-12-03T11:00:00.000Z") }, now))
      .toMatchObject({ state: "overdue", overdueMs: 60 * 60 * 1000, targetHours: 1 });
  });
  it("warns within the severity-specific final quarter of the response window", () => {
    expect(classifyHazardSla({ severity: "high", status: "triaged", dueAt: new Date("2026-12-03T13:00:00.000Z") }, now).state).toBe("at_risk");
    expect(classifyHazardSla({ severity: "high", status: "triaged", dueAt: new Date("2026-12-03T14:30:00.000Z") }, now).state).toBe("on_track");
  });
  it("does not classify resolved or closed hazards as overdue", () => {
    expect(classifyHazardSla({ severity: "critical", status: "resolved", dueAt: new Date("2026-12-03T10:00:00.000Z") }, now).state).toBe("completed");
    expect(classifyHazardSla({ severity: "critical", status: "closed", dueAt: new Date("2026-12-03T10:00:00.000Z") }, now).state).toBe("completed");
  });
  it("keeps legacy records without deadlines visible as untracked", () => {
    expect(classifyHazardSla({ severity: "medium", status: "open" }, now)).toMatchObject({ state: "untracked", remainingMs: null });
  });
});
