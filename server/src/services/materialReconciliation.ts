export interface MovementInput {
  movementType: "inbound" | "outbound" | "adjustment";
  adjustmentDirection?: "increase" | "decrease" | null;
  tonnes: number;
}
export function reconcileStockpile(input: { openingTonnes: number; movements: MovementInput[] }) {
  const inboundTonnes = input.movements.filter(item => item.movementType === "inbound").reduce((sum, item) => sum + item.tonnes, 0);
  const outboundTonnes = input.movements.filter(item => item.movementType === "outbound").reduce((sum, item) => sum + item.tonnes, 0);
  const adjustmentIncreaseTonnes = input.movements.filter(item => item.movementType === "adjustment" && item.adjustmentDirection === "increase").reduce((sum, item) => sum + item.tonnes, 0);
  const adjustmentDecreaseTonnes = input.movements.filter(item => item.movementType === "adjustment" && item.adjustmentDirection === "decrease").reduce((sum, item) => sum + item.tonnes, 0);
  const closingTonnes = input.openingTonnes + inboundTonnes - outboundTonnes + adjustmentIncreaseTonnes - adjustmentDecreaseTonnes;
  return {
    openingTonnes: Number(input.openingTonnes.toFixed(2)),
    inboundTonnes: Number(inboundTonnes.toFixed(2)),
    outboundTonnes: Number(outboundTonnes.toFixed(2)),
    adjustmentIncreaseTonnes: Number(adjustmentIncreaseTonnes.toFixed(2)),
    adjustmentDecreaseTonnes: Number(adjustmentDecreaseTonnes.toFixed(2)),
    closingTonnes: Number(closingTonnes.toFixed(2)),
    movementCount: input.movements.length,
    negativeBalance: closingTonnes < 0
  };
}
