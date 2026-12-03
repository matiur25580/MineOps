import type { HazardStatus } from "./hazardLifecycle.js";

export type HazardSeverity = "low" | "medium" | "high" | "critical";
export type HazardSlaState = "completed" | "untracked" | "overdue" | "at_risk" | "on_track";

const targetHours: Record<HazardSeverity, number> = {
  critical: 1,
  high: 4,
  medium: 24,
  low: 72
};

export function classifyHazardSla(input: {
  dueAt?: Date | null;
  status: HazardStatus;
  severity: HazardSeverity;
}, now: Date) {
  if (input.status === "resolved" || input.status === "closed") {
    return { state: "completed" as const, targetHours: targetHours[input.severity], remainingMs: 0, overdueMs: 0 };
  }
  if (!input.dueAt || !Number.isFinite(input.dueAt.getTime())) {
    return { state: "untracked" as const, targetHours: targetHours[input.severity], remainingMs: null, overdueMs: 0 };
  }
  const remainingMs = input.dueAt.getTime() - now.getTime();
  if (remainingMs < 0) {
    return { state: "overdue" as const, targetHours: targetHours[input.severity], remainingMs: 0, overdueMs: Math.abs(remainingMs) };
  }
  const warningWindowMs = targetHours[input.severity] * 60 * 60 * 1000 * 0.25;
  return {
    state: remainingMs <= warningWindowMs ? "at_risk" as const : "on_track" as const,
    targetHours: targetHours[input.severity],
    remainingMs,
    overdueMs: 0
  };
}
