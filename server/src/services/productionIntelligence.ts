export function calculateShiftMetrics(input: { startedAt: Date; endedAt: Date; tonnesProduced: number; operatingHours: number; idleHours: number; downtimeHours: number }) {
  const durationHours = Math.max(0, (input.endedAt.getTime() - input.startedAt.getTime()) / 3_600_000);
  const equipmentTrackedHours = input.operatingHours + input.idleHours + input.downtimeHours;
  return {
    durationHours: Number(durationHours.toFixed(2)),
    tonnesPerShiftHour: durationHours > 0 ? Number((input.tonnesProduced / durationHours).toFixed(2)) : 0,
    equipmentTrackedHours: Number(equipmentTrackedHours.toFixed(2)),
    utilizationPercent: equipmentTrackedHours > 0 ? Number((input.operatingHours / equipmentTrackedHours * 100).toFixed(2)) : 0
  };
}
