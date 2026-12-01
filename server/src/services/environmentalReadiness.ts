export type EnvironmentalAssessment="within_limit"|"above_maximum"|"below_minimum"|"unclassified";
export function assessEnvironmentalSample(input:{value:number;unit:string;standard?:{unit:string;minimum?:number|null;maximum?:number|null}|null}):EnvironmentalAssessment{
 if(!input.standard)return "unclassified";
 if(input.standard.unit!==input.unit)throw new Error("Sample unit must match the active environmental standard");
 if(typeof input.standard.maximum==="number"&&input.value>input.standard.maximum)return "above_maximum";
 if(typeof input.standard.minimum==="number"&&input.value<input.standard.minimum)return "below_minimum";
 return "within_limit";
}
export type DrillResult="pass"|"partial"|"fail";
export function evaluateEmergencyDrill(input:{expectedPeople:number;actualPeopleAccounted:number;targetMinutes:number;evacuationMinutes:number;criticalFindings:number}):DrillResult{
 if(input.actualPeopleAccounted>=input.expectedPeople&&input.evacuationMinutes<=input.targetMinutes&&input.criticalFindings===0)return "pass";
 if(input.actualPeopleAccounted>=Math.ceil(input.expectedPeople*0.9)&&input.evacuationMinutes<=input.targetMinutes*1.25&&input.criticalFindings===0)return "partial";
 return "fail";
}
