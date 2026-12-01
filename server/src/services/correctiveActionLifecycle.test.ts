import { describe, expect, it } from "vitest";
import { canTransitionCorrectiveAction } from "./correctiveActionLifecycle.js";

describe("corrective action lifecycle", () => {
  it("allows work to move through implementation and verification", () => {
    expect(canTransitionCorrectiveAction("open", "in_progress")).toBe(true);
    expect(canTransitionCorrectiveAction("in_progress", "pending_verification")).toBe(true);
    expect(canTransitionCorrectiveAction("pending_verification", "verified")).toBe(true);
  });
  it("requires failed verification to return to implementation", () => {
    expect(canTransitionCorrectiveAction("pending_verification", "in_progress")).toBe(true);
    expect(canTransitionCorrectiveAction("pending_verification", "open")).toBe(false);
  });
  it("keeps terminal states closed", () => {
    expect(canTransitionCorrectiveAction("verified", "in_progress")).toBe(false);
    expect(canTransitionCorrectiveAction("cancelled", "open")).toBe(false);
  });
  it("does not allow skipping verification", () => {
    expect(canTransitionCorrectiveAction("in_progress", "verified")).toBe(false);
    expect(canTransitionCorrectiveAction("open", "verified")).toBe(false);
  });
});
