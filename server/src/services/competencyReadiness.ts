export type CompetencyEvidence = { competencyCode: string; status: "active" | "suspended" | "revoked"; assessmentScore: number; passingScore: number; expiresAt: Date };
export function isCompetencyCurrent(item: CompetencyEvidence, now: Date): boolean {
  return item.status === "active" && item.assessmentScore >= item.passingScore && item.expiresAt.getTime() > now.getTime();
}
export function evaluateWorkerReadiness(requiredCodes: string[], evidence: CompetencyEvidence[], now: Date) {
  const current = new Set(evidence.filter(item => isCompetencyCurrent(item, now)).map(item => item.competencyCode.toUpperCase()));
  const missingCodes = [...new Set(requiredCodes.map(code => code.trim().toUpperCase()))].filter(code => !current.has(code));
  return { eligible: missingCodes.length === 0, requiredCount: new Set(requiredCodes).size, currentCount: new Set(requiredCodes.map(code => code.toUpperCase()).filter(code => current.has(code))).size, missingCodes };
}
