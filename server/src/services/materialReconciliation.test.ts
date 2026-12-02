import { describe, expect, it } from "vitest";
import { reconcileStockpile } from "./materialReconciliation.js";

describe("reconcileStockpile", () => {
  it("reconciles receipts, dispatches and controlled adjustments", () => {
    expect(reconcileStockpile({ openingTonnes: 100, movements: [
      { movementType: "inbound", tonnes: 75 },
      { movementType: "outbound", tonnes: 30 },
      { movementType: "adjustment", adjustmentDirection: "increase", tonnes: 5 },
      { movementType: "adjustment", adjustmentDirection: "decrease", tonnes: 10 }
    ] })).toEqual({ openingTonnes: 100, inboundTonnes: 75, outboundTonnes: 30, adjustmentIncreaseTonnes: 5, adjustmentDecreaseTonnes: 10, closingTonnes: 140, movementCount: 4, negativeBalance: false });
  });
  it("flags a negative calculated balance without silently clamping it", () => {
    expect(reconcileStockpile({ openingTonnes: 5, movements: [{ movementType: "outbound", tonnes: 12 }] }).negativeBalance).toBe(true);
  });
});
