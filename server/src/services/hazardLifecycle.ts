export type HazardStatus="open"|"triaged"|"mitigating"|"resolved"|"closed";
const transitions:Record<HazardStatus,HazardStatus[]>={open:["triaged","mitigating"],triaged:["mitigating","resolved"],mitigating:["triaged","resolved"],resolved:["closed","mitigating"],closed:[]};
export function canTransitionHazard(from:HazardStatus,to:HazardStatus):boolean{return transitions[from].includes(to);}
export function hazardResponseTargetHours(severity:"low"|"medium"|"high"|"critical"):number{return({critical:1,high:4,medium:24,low:72})[severity];}
