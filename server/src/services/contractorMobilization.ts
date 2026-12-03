import { evaluateWorkerReadiness,type CompetencyEvidence } from "./competencyReadiness.js";
export type MobilizationStatus="draft"|"submitted"|"approved"|"rejected";
export function isSafeEvidenceReference(value:string){return /^(vault|s3|gs):\/\/[A-Za-z0-9._\/-]+$/.test(value)&&!value.includes("..");}
export function evaluateMobilizationReadiness(input:{workerActive:boolean;workerSiteId:string;siteId:string;inductionCompletedAt:Date;inductionExpiresAt:Date;medicalFitnessExpiresAt:Date;inductionEvidenceReference:string;medicalEvidenceReference:string;requiredCompetencyCodes:string[];competencies:CompetencyEvidence[]},now:Date){
 const competency=evaluateWorkerReadiness(input.requiredCompetencyCodes,input.competencies,now);
 const checks={workerActive:input.workerActive,workerAssignedToSite:input.workerSiteId===input.siteId,inductionCompleted:input.inductionCompletedAt.getTime()<=now.getTime(),inductionCurrent:input.inductionExpiresAt.getTime()>now.getTime(),medicalFitnessCurrent:input.medicalFitnessExpiresAt.getTime()>now.getTime(),inductionEvidenceValid:isSafeEvidenceReference(input.inductionEvidenceReference),medicalEvidenceValid:isSafeEvidenceReference(input.medicalEvidenceReference),competenciesCurrent:competency.eligible};
 return {eligible:Object.values(checks).every(Boolean),checks,missingCompetencyCodes:competency.missingCodes};
}
export function canSubmitMobilization(status:MobilizationStatus){return status==="draft"||status==="rejected";}
export function canReviewMobilization(status:MobilizationStatus,decision:"approved"|"rejected"){return status==="submitted"&&(decision==="approved"||decision==="rejected");}
