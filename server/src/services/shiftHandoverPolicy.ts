export function isValidShiftWindow(startedAt: Date, endedAt: Date): boolean {
  const duration = endedAt.getTime() - startedAt.getTime();
  return Number.isFinite(duration) && duration > 0 && duration <= 24 * 60 * 60 * 1000;
}

export function canAcknowledgeHandover(incomingSupervisorId: string, actorId: string): boolean {
  return incomingSupervisorId === actorId;
}

export function isUnresolvedHazard(status: string): boolean {
  return status !== "resolved" && status !== "closed";
}

export function isOpenCorrectiveAction(status: string): boolean {
  return status === "open" || status === "in_progress" || status === "pending_verification";
}
