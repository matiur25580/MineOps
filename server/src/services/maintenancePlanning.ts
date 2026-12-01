export type MaintenanceDueState = "overdue" | "due_soon" | "scheduled" | "paused" | "retired";

export function getMaintenanceDueState(input: {
  nextDueAt: Date;
  status: "active" | "paused" | "retired";
  now?: Date;
  dueSoonDays?: number;
}): MaintenanceDueState {
  if (input.status === "paused") return "paused";
  if (input.status === "retired") return "retired";
  const now = input.now ?? new Date();
  const dueSoonDays = input.dueSoonDays ?? 7;
  if (input.nextDueAt.getTime() < now.getTime()) return "overdue";
  if (input.nextDueAt.getTime() <= now.getTime() + dueSoonDays * 24 * 60 * 60_000) return "due_soon";
  return "scheduled";
}

export function calculateNextMaintenanceDue(performedAt: Date, intervalDays: number): Date {
  const next = new Date(performedAt);
  next.setUTCDate(next.getUTCDate() + intervalDays);
  return next;
}
