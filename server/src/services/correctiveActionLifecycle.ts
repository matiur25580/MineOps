export type CorrectiveActionStatus = "open" | "in_progress" | "pending_verification" | "verified" | "cancelled";

const transitions: Record<CorrectiveActionStatus, CorrectiveActionStatus[]> = {
  open: ["in_progress", "cancelled"],
  in_progress: ["pending_verification", "cancelled"],
  pending_verification: ["in_progress", "verified"],
  verified: [],
  cancelled: []
};

export function canTransitionCorrectiveAction(from: CorrectiveActionStatus, to: CorrectiveActionStatus): boolean {
  return transitions[from].includes(to);
}
