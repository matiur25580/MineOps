import { FormEvent, useEffect, useState } from "react";
type Site={_id:string;siteCode:string;name:string};
type Equipment={_id:string;equipmentCode:string;name:string;status:string};
type Worker={_id:string;employeeNumber:string;name:string;jobTitle:string;status:string;siteId?:string|{_id:string;name:string}};
type Shift={_id:string;shiftCode:string;shiftType:string;startedAt:string;endedAt:string;material:string;tonnesProduced:number;status:string;rejectionReason?:string;siteId?:{name:string;siteCode:string};workerIds:Array<{name:string;employeeNumber:string}>;createdBy?:{name:string};reviewedBy?:{name:string}};
type Competency={_id:string;competencyCode:string;title:string;category:string;level:number;assessmentScore:number;passingScore:number;assessedAt:string;expiresAt:string;status:string;workerId?:{name:string;employeeNumber:string}};
type Summary={approvedShifts:number;tonnesProduced:number;operatingHours:number;idleHours:number;downtimeHours:number};
const API=(import.meta.env.VITE_API_URL??"http://localhost:4000/api/v1").replace(/\/$/,"");
async function request<T>(path:string,token:string,init:RequestInit={}):Promise<T>{
 const response=await fetch(API+path,{...init,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,...init.headers}});
 const body=await response.json();if(!response.ok)throw new Error(body.error?.message??body.error?.code??"Request failed");return body as T;
}
export function OperationsIntelligenceWorkspace({token,sites,equipment,role}:{token:string;sites:Site[];equipment:Equipment[];role:string}){
 const [workers,setWorkers]=useState<Worker[]>([]),[shifts,setShifts]=useState<Shift[]>([]),[competencies,setCompetencies]=useState<Competency[]>([]),[summary,setSummary]=useState<Summary|null>(null);
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const canManage=["owner","admin","supervisor","safety_officer"].includes(role),canReview=["owner","admin","supervisor"].includes(role);
 const [shift,setShift]=useState({shiftCode:"",siteId:"",shiftType:"day",startedAt:"",endedAt:"",material:"ore",tonnesProduced:"0",workerIds:[] as string[],equipmentId:"",operatingHours:"0",idleHours:"0",downtimeHours:"0",notes:""});
 const [competency,setCompetency]=useState({workerId:"",competencyCode:"",title:"",category:"equipment_operation",level:"1",assessmentScore:"100",passingScore:"80",assessedAt:new Date().toISOString().slice(0,16),expiresAt:"",evidenceReference:"",assessorNotes:""});
 const [readiness,setReadiness]=useState<{eligibleCount:number;ineligibleCount:number;items:Array<{worker:Worker;eligible:boolean;missingCodes:string[]}>}|null>(null);
 const [readinessSite,setReadinessSite]=useState(""),[requiredCodes,setRequiredCodes]=useState("EXCAVATOR,WORK_AT_HEIGHT");
 async function refresh(){
  try{
   const [workerResult,shiftResult,competencyResult,analytics]=await Promise.all([
    request<{items:Worker[]}>("/workers?pageSize=100",token),
    request<{items:Shift[]}>("/production-shifts?pageSize=50",token),
    request<{items:Competency[]}>("/competencies?pageSize=50",token),
    request<{summary:Summary}>("/production-shifts/summary",token)
   ]);
   setWorkers(workerResult.items);setShifts(shiftResult.items);setCompetencies(competencyResult.items);setSummary(analytics.summary);setError("");
  }catch(e){setError(e instanceof Error?e.message:"Unable to load operations intelligence");}
 }
 useEffect(()=>{void refresh();},[token]);
 async function createShift(event:FormEvent){
  event.preventDefault();setBusy(true);setError("");
  try{
   const payload={...shift,tonnesProduced:Number(shift.tonnesProduced),workerIds:shift.workerIds,equipmentHours:shift.equipmentId?[{equipmentId:shift.equipmentId,operatingHours:Number(shift.operatingHours),idleHours:Number(shift.idleHours),downtimeHours:Number(shift.downtimeHours)}]:[],startedAt:new Date(shift.startedAt).toISOString(),endedAt:new Date(shift.endedAt).toISOString()};
   const result=await request<{item:Shift}>("/production-shifts",token,{method:"POST",body:JSON.stringify(payload)});
   await request("/production-shifts/"+result.item._id+"/submit",token,{method:"PATCH",body:JSON.stringify({})});
   setShift({...shift,shiftCode:"",tonnesProduced:"0",workerIds:[],notes:""});await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Unable to record shift");}finally{setBusy(false);}
 }
 async function reviewShift(item:Shift,decision:"approve"|"reject"){
  setBusy(true);setError("");
  try{await request("/production-shifts/"+item._id+"/review",token,{method:"PATCH",body:JSON.stringify({decision,reason:decision==="reject"?"Please correct the shift record and resubmit.":undefined})});await refresh();}
  catch(e){setError(e instanceof Error?e.message:"Unable to review shift");}finally{setBusy(false);}
 }
 async function createCompetency(event:FormEvent){
  event.preventDefault();setBusy(true);setError("");
  try{
   await request("/competencies",token,{method:"POST",body:JSON.stringify({...competency,level:Number(competency.level),assessmentScore:Number(competency.assessmentScore),passingScore:Number(competency.passingScore),assessedAt:new Date(competency.assessedAt).toISOString(),expiresAt:new Date(competency.expiresAt).toISOString()})});
   setCompetency({...competency,workerId:"",competencyCode:"",title:"",evidenceReference:"",assessorNotes:""});await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Unable to record competency");}finally{setBusy(false);}
 }
 async function changeCompetency(item:Competency,status:"suspended"|"revoked"){
  const reason=window.prompt("Enter reason for "+status+" (at least 8 characters):");if(!reason||reason.trim().length<8)return;
  setBusy(true);setError("");
  try{await request("/competencies/"+item._id+"/status",token,{method:"PATCH",body:JSON.stringify({status,reason})});await refresh();}
  catch(e){setError(e instanceof Error?e.message:"Unable to update competency");}finally{setBusy(false);}
 }
 async function evaluateReadiness(event:FormEvent){
  event.preventDefault();setError("");
  try{const result=await request<{eligibleCount:number;ineligibleCount:number;items:Array<{worker:Worker;eligible:boolean;missingCodes:string[]}>}>("/competencies/readiness?siteId="+encodeURIComponent(readinessSite)+"&requiredCodes="+encodeURIComponent(requiredCodes),token);setReadiness(result);}
  catch(e){setError(e instanceof Error?e.message:"Unable to evaluate workforce readiness");}
 }
 const activeWorkers=workers.filter(w=>w.status==="active");
 const workersForSite=activeWorkers.filter(w=>{const id=typeof w.siteId==="string"?w.siteId:w.siteId?._id;return !shift.siteId||id===shift.siteId;});
 const equipmentForSite=equipment.filter(e=>e.status!=="out_of_service");
 return <section className="operations-intelligence">
  <div className="maintenance-header"><div><p className="eyebrow">M7 / M8 · PRODUCTION & WORKFORCE INTELLIGENCE</p><h2>Shift performance & competency assurance</h2><p className="muted">Controlled shift reporting, equipment-hour analysis and evidence-based worker readiness</p></div><button className="ghost" onClick={()=>void refresh()}>↻ Refresh</button></div>
  {error&&<p className="error banner">{error}</p>}
  <div className="maintenance-metrics">
   {[["Approved shifts",summary?.approvedShifts??0],["Approved tonnes",Math.round(summary?.tonnesProduced??0).toLocaleString()],["Equipment operating hours",(summary?.operatingHours??0).toFixed(1)],["Equipment downtime hours",(summary?.downtimeHours??0).toFixed(1)]].map(([label,value])=><article className="metric" key={label}><span>{label}</span><strong>{value}</strong></article>)}
  </div>
  <div className="maintenance-grid">
   <form className="panel stack-form maintenance-form" onSubmit={createShift}>
    <p className="eyebrow">M7 · PRODUCTION SHIFT REPORT</p><h3>Record and submit shift</h3>
    <input required minLength={2} value={shift.shiftCode} onChange={e=>setShift({...shift,shiftCode:e.target.value})} placeholder="Shift reference e.g. PIT-A-2026-1201-D"/>
    <select required value={shift.siteId} onChange={e=>setShift({...shift,siteId:e.target.value,workerIds:[]})}><option value="">Choose site</option>{sites.map(s=><option key={s._id} value={s._id}>{s.siteCode} · {s.name}</option>)}</select>
    <select value={shift.shiftType} onChange={e=>setShift({...shift,shiftType:e.target.value})}><option value="day">Day shift</option><option value="night">Night shift</option></select>
    <label>Shift start<input type="datetime-local" required value={shift.startedAt} onChange={e=>setShift({...shift,startedAt:e.target.value})}/></label>
    <label>Shift end<input type="datetime-local" required value={shift.endedAt} onChange={e=>setShift({...shift,endedAt:e.target.value})}/></label>
    <input required minLength={2} value={shift.material} onChange={e=>setShift({...shift,material:e.target.value})} placeholder="Material / product"/>
    <label>Production quantity (tonnes)<input type="number" min="0" max="100000000" required value={shift.tonnesProduced} onChange={e=>setShift({...shift,tonnesProduced:e.target.value})}/></label>
    <label>Workers on shift<select multiple required value={shift.workerIds} onChange={e=>setShift({...shift,workerIds:Array.from(e.target.selectedOptions,o=>o.value)})}>{workersForSite.map(w=><option key={w._id} value={w._id}>{w.employeeNumber} · {w.name}</option>)}</select></label>
    <label>Equipment tracked (optional)<select value={shift.equipmentId} onChange={e=>setShift({...shift,equipmentId:e.target.value})}><option value="">No equipment-hour breakdown</option>{equipmentForSite.map(e=><option key={e._id} value={e._id}>{e.equipmentCode} · {e.name}</option>)}</select></label>
    {shift.equipmentId&&<div className="inline-form maintenance-inline"><label>Operating h<input type="number" min="0" max="24" step=".25" value={shift.operatingHours} onChange={e=>setShift({...shift,operatingHours:e.target.value})}/></label><label>Idle h<input type="number" min="0" max="24" step=".25" value={shift.idleHours} onChange={e=>setShift({...shift,idleHours:e.target.value})}/></label><label>Downtime h<input type="number" min="0" max="24" step=".25" value={shift.downtimeHours} onChange={e=>setShift({...shift,downtimeHours:e.target.value})}/></label></div>}
    <textarea value={shift.notes} onChange={e=>setShift({...shift,notes:e.target.value})} placeholder="Shift notes / production constraints"/>
    <button disabled={busy||!sites.length||!workersForSite.length}>Submit shift for independent review</button>
   </form>
   <article className="panel maintenance-register">
    <div className="panel-head"><div><p className="eyebrow">M7 · SHIFT REGISTER</p><h3>Production reports & approvals</h3></div><span className="count">{shifts.length} records</span></div>
    <div className="table-list">{shifts.map(item=><div className="maintenance-row" key={item._id}><div className="maintenance-info"><strong>{item.shiftCode} · {item.siteId?.name??"Mine site"}</strong><small>{item.shiftType} · {item.material} · {item.tonnesProduced.toLocaleString()} tonnes · {new Date(item.startedAt).toLocaleString()}</small><small>{item.workerIds.length} workers · submitted by {item.createdBy?.name??"member"}</small><span className={"pill "+item.status}>{item.status}</span>{item.rejectionReason&&<small>Review note: {item.rejectionReason}</small>}</div>{canReview&&item.status==="submitted"&&<div className="maintenance-actions"><button className="mini-action" disabled={busy||item.createdBy?.name===undefined} onClick={()=>void reviewShift(item,"approve")}>Approve</button><button className="mini-action secondary-action" disabled={busy} onClick={()=>void reviewShift(item,"reject")}>Reject</button></div>}</div>)}{shifts.length===0&&<p className="empty">No shift reports have been submitted.</p>}</div>
   </article>
  </div>
  <div className="maintenance-header" style={{marginTop:26}}><div><p className="eyebrow">M8 · COMPETENCY & TRAINING ASSURANCE</p><h2>Worker competency register</h2></div><span className="count">{competencies.length} recent records</span></div>
  <div className="maintenance-grid">
   {canManage&&<form className="panel stack-form maintenance-form" onSubmit={createCompetency}>
    <h3>Record assessed competency</h3>
    <select required value={competency.workerId} onChange={e=>setCompetency({...competency,workerId:e.target.value})}><option value="">Choose active worker</option>{activeWorkers.map(w=><option key={w._id} value={w._id}>{w.employeeNumber} · {w.name}</option>)}</select>
    <input required minLength={2} value={competency.competencyCode} onChange={e=>setCompetency({...competency,competencyCode:e.target.value.toUpperCase()})} placeholder="Competency code e.g. EXCAVATOR"/>
    <input required minLength={2} value={competency.title} onChange={e=>setCompetency({...competency,title:e.target.value})} placeholder="Competency title"/>
    <select value={competency.category} onChange={e=>setCompetency({...competency,category:e.target.value})}>{["equipment_operation","high_risk_work","safety","emergency_response","technical","environmental","other"].map(x=><option key={x}>{x}</option>)}</select>
    <div className="inline-form maintenance-inline"><label>Level (1–5)<input type="number" min="1" max="5" value={competency.level} onChange={e=>setCompetency({...competency,level:e.target.value})}/></label><label>Score<input type="number" min="0" max="100" value={competency.assessmentScore} onChange={e=>setCompetency({...competency,assessmentScore:e.target.value})}/></label><label>Pass mark<input type="number" min="0" max="100" value={competency.passingScore} onChange={e=>setCompetency({...competency,passingScore:e.target.value})}/></label></div>
    <label>Assessment date<input type="datetime-local" required value={competency.assessedAt} onChange={e=>setCompetency({...competency,assessedAt:e.target.value})}/></label>
    <label>Valid until<input type="datetime-local" required value={competency.expiresAt} onChange={e=>setCompetency({...competency,expiresAt:e.target.value})}/></label>
    <input value={competency.evidenceReference} onChange={e=>setCompetency({...competency,evidenceReference:e.target.value})} placeholder="Evidence reference (metadata only)"/>
    <textarea value={competency.assessorNotes} onChange={e=>setCompetency({...competency,assessorNotes:e.target.value})} placeholder="Assessment notes"/>
    <button disabled={busy||!activeWorkers.length}>Record competency evidence</button>
   </form>}
   <article className="panel maintenance-register">
    <div className="panel-head"><div><p className="eyebrow">COMPETENCY REGISTER</p><h3>Expiry and status oversight</h3></div></div>
    <div className="table-list">{competencies.map(item=><div className="maintenance-row" key={item._id}><div className="maintenance-info"><strong>{item.competencyCode} · {item.title}</strong><small>{item.workerId?.employeeNumber} · {item.workerId?.name} · level {item.level} · score {item.assessmentScore}/{item.passingScore}</small><small>Valid until {new Date(item.expiresAt).toLocaleDateString()}</small><span className={"pill "+(item.status==="active"&&new Date(item.expiresAt)>new Date()&&item.assessmentScore>=item.passingScore?"scheduled":item.status)}>{new Date(item.expiresAt)<=new Date()?"expired":item.status}</span></div>{canManage&&item.status==="active"&&<div className="maintenance-actions"><button className="mini-action secondary-action" disabled={busy} onClick={()=>void changeCompetency(item,"suspended")}>Suspend</button><button className="mini-action secondary-action" disabled={busy} onClick={()=>void changeCompetency(item,"revoked")}>Revoke</button></div>}</div>)}{competencies.length===0&&<p className="empty">No competency evidence recorded yet.</p>}</div>
   </article>
  </div>
  <form className="panel stack-form" style={{marginTop:14}} onSubmit={evaluateReadiness}>
   <p className="eyebrow">WORKFORCE READINESS SCREEN</p><h3>Check active workers against required competencies</h3>
   <div className="inline-form maintenance-inline"><select required value={readinessSite} onChange={e=>setReadinessSite(e.target.value)}><option value="">Choose mine site</option>{sites.map(s=><option key={s._id} value={s._id}>{s.siteCode} · {s.name}</option>)}</select><input required value={requiredCodes} onChange={e=>setRequiredCodes(e.target.value)} placeholder="Comma-separated codes"/></div>
   <button disabled={!readinessSite}>Evaluate documented readiness</button>
   {readiness&&<><div className="maintenance-metrics"><article className="metric"><span>Eligible workers</span><strong>{readiness.eligibleCount}</strong></article><article className="metric"><span>Not yet eligible</span><strong>{readiness.ineligibleCount}</strong></article></div><div className="table-list">{readiness.items.map(item=><div className="list-row" key={item.worker._id}><div><strong>{item.worker.employeeNumber} · {item.worker.name}</strong><small>{item.worker.jobTitle} · {item.missingCodes.length? "Missing / expired: "+item.missingCodes.join(", "):"All required records current"}</small></div><span className={"pill "+(item.eligible?"scheduled":"overdue")}>{item.eligible?"eligible":"not eligible"}</span></div>)}</div></>}
   <p className="security-note">This is a document-based screening aid, not statutory authorization, a site induction check, live worker tracking or a substitute for supervisor confirmation.</p>
  </form>
 </section>;
}
