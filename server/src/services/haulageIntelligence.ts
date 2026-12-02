export interface HaulageCycleInput {
  loadedAt: Date;
  arrivedAt: Date;
  dumpedAt: Date;
  queueMinutes: number;
  payloadTonnes: number;
}
export function calculateHaulageMetrics(cycles: HaulageCycleInput[]) {
  const duration = (start: Date, end: Date) => Math.max(0, (end.getTime() - start.getTime()) / 60_000);
  const loadMinutes = cycles.map(cycle => duration(cycle.loadedAt, cycle.arrivedAt));
  const dumpMinutes = cycles.map(cycle => duration(cycle.arrivedAt, cycle.dumpedAt));
  const totalTonnes = cycles.reduce((sum, cycle) => sum + cycle.payloadTonnes, 0);
  const average = (values: number[]) => values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)) : 0;
  const totalMinutes = cycles.reduce((sum, cycle) => sum + duration(cycle.loadedAt, cycle.dumpedAt), 0);
  return {
    approvedCycles: cycles.length,
    payloadTonnes: Number(totalTonnes.toFixed(2)),
    averagePayloadTonnes: cycles.length ? Number((totalTonnes / cycles.length).toFixed(2)) : 0,
    averageLoadToArrivalMinutes: average(loadMinutes),
    averageQueueMinutes: average(cycles.map(cycle => cycle.queueMinutes)),
    averageArrivalToDumpMinutes: average(dumpMinutes),
    totalCycleMinutes: Number(totalMinutes.toFixed(1)),
    tonnesPerCycleHour: totalMinutes > 0 ? Number((totalTonnes / (totalMinutes / 60)).toFixed(2)) : 0
  };
}
