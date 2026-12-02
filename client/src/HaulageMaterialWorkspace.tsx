import { FormEvent, useEffect, useState } from "react";
type Site={_id:string;siteCode:string;name:string};
type Equipment={_id:string;equipmentCode:string;name:string;category:string;status:string};
type Worker={_id:string;employeeNumber:string;name:string;status:string;siteId?:string|{_id:string}};
type Shift={_id:string;shiftCode:string;material:string;siteId?:string|{_id:string;siteCode?:string;name?:string};startedAt:string;endedAt:string;status:string};
type Cycle={_id:string;cycleCode:string;material:string;sourceLocation:string;destinationLocation:string;payloadTonnes:number;loadedAt:string;arrivedAt:string;dumpedAt:string;queueMinutes:number;status:string;equipmentId?:{equipmentCode:string;name:string};operatorId?:{employeeNumber:string;name:string};shiftId?:{shiftCode:string}};
type Movement={_id:string;movementCode:string;stockpileCode:string;material:string;movementType:string;adjustmentDirection?:string;tonnes:number;occurredAt:string;sourceType:string};
type Metrics={approvedCycles:number;payloadTonnes:number;averagePayloadTonnes:number;averageLoadToArrivalMinutes:number;averageQueueMinutes:number;averageArrivalToDumpMinutes:number;totalCycleMinutes:number;tonnesPerCycleHour:number};
type Reconciliation={openingTonnes:number;inboundTonnes:number;outboundTonnes:number;adjustmentIncreaseTonnes:number;adjustmentDecreaseTonnes:number;closingTonnes:number;movementCount:number;negativeBalance:boolean};
const API=(import.meta.env.VITE_API_URL??"http://localhost:4000/api/v1").replace(/\/$/,"");
async function request<T>(path:string,token:string,init:RequestInit={}):Promise<T>{const response=await fetch(API+path,{...init,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,...init.headers}});const body=await response.json();if(!response.ok)throw new Error(body.error?.message??body.error?.code??"Request failed");return body as T;}
const localInput=(date:Date)=>{const d=new Date(date.getTime()-date.getTimezoneOffset()*60000);return d.toISOString().slice(0,16);};
export function HaulageMaterialWorkspace({token,sites,equipment,role}:{token:string;sites:Site[];equipment:Equipment[];role:string}){
 const [workers,setWorkers]=useState<Worker[]>([]),[shifts,setShifts]=useState<Shift[]>([]),[cycles,setCycles]=useState<Cycle[]>([]),[movements,setMovements]=useState<Movement[]>([]),[metrics,setMetrics]=useState<Metrics|null>(null);
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [cycle,setCycle]=useState({cycleCode:"",shiftId:"",equipmentId:"",operatorId:"",material:"",sourceLocation:"",destinationLocation:"",payloadTonnes:"0",loadedAt:"",arrivedAt:"",dumpedAt:"",queueMinutes:"0",notes:""});
 const [movement,setMovement]=useState({siteId:"",stockpileCode:"",material:"",movementType:"inbound",adjustmentDirection:"increase",tonnes:"0",occurredAt:localInput(new Date()),sourceType:"manual",sourceId:"",notes:""});
 const [recon,setRecon]=useState({siteId:"",stockpileCode:"",material:"",from:localInput(new Date(Date.now()-30*86400000)),to:localInput(new Date()),openingTonnes:"0"});
 const [reconciliation,setReconciliation]=useState<Reconciliation|null>(null);
 const canManage=["owner","admin","supervisor"].includes(role);
 async function refresh(){
  const [w,s,c,m,a]=await Promise.all([
   request<{items:Worker[]}>("/workers?pageSize=100",token),request<{items:Shift[]}>("/production-shifts?pageSize=100",token),
   request<{items:Cycle[]}>("/haulage?pageSize=30",token),request<{items:Movement[]}>("/material-movements?pageSize=30",token),
   request<{metrics:Metrics}>("/haulage/summary",token)
  ]);
  setWorkers(w.items);setShifts(s.items);setCycles(c.items);setMovements(m.items);setMetrics(a.metrics);
 }
 useEffect(()=>{void refresh().catch(e=>setError(e instanceof Error?e.message:"Unable to load haulage and material data"));},[token]);
 const selectedShift=shifts.find(s=>s._id===cycle.shiftId);
 const siteId=selectedShift?(typeof selectedShift.siteId==="string"?selectedShift.siteId:selectedShift.siteId?._id):"";
 const eligibleEquipment=equipment.filter(e=>e.category==="haul_truck"&&e.status!=="out_of_service");
 const eligibleWorkers=workers.filter(w=>w.status==="active"&&(!siteId||(typeof w.siteId==="string"?w.siteId:w.siteId?._id)===siteId));
 async function createCycle(event:FormEvent){
  event.preventDefault();setBusy(true);setError("");
  try{await request("/haulage",token,{method:"POST",body:JSON.stringify({...cycle,payloadTonnes:Number(cycle.payloadTonnes),queueMinutes:Number(cycle.queueMinutes),loadedAt:new Date(cycle.loadedAt).toISOString(),arrivedAt:new Date(cycle.arrivedAt).toISOString(),dumpedAt:new Date(cycle.dumpedAt).toISOString()})});setCycle({...cycle,cycleCode:"",payloadTonnes:"0",notes:""});await refresh();}
  catch(e){setError(e instanceof Error?e.message:"Unable to record haulage cycle");}finally{setBusy(false);}
 }
 async function review(item:Cycle,decision:"approve"|"reject"){
  const reason=decision==="reject"?window.prompt("Provide a rejection reason (8+ characters):")??"":undefined;if(decision==="reject"&&reason!.trim().length<8)return;
  setBusy(true);setError("");try{await request("/haulage/"+item._id+"/review",token,{method:"PATCH",body:JSON.stringify({decision,reason})});await refresh();}catch(e){setError(e instanceof Error?e.message:"Unable to review cycle");}finally{setBusy(false);}
 }
 async function createMovement(event:FormEvent){
  event.preventDefault();setBusy(true);setError("");
  try{await request("/material-movements",token,{method:"POST",body:JSON.stringify({...movement,tonnes:Number(movement.tonnes),occurredAt:new Date(movement.occurredAt).toISOString(),sourceId:movement.sourceType==="manual"?undefined:movement.sourceId,adjustmentDirection:movement.movementType==="adjustment"?movement.adjustmentDirection:undefined})});setMovement({...movement,stockpileCode:"",tonnes:"0",sourceId:"",notes:""});await refresh();}
  catch(e){setError(e instanceof Error?e.message:"Unable to record material movement");}finally{setBusy(false);}
 }
 async function runReconciliation(event:FormEvent){
  event.preventDefault();setBusy(true);setError("");
  try{const query=new URLSearchParams({...recon,from:new Date(recon.from).toISOString(),to:new Date(recon.to).toISOString()});const result=await request<{reconciliation:Reconciliation}>("/material-movements/reconciliation?"+query.toString(),token);setReconciliation(result.reconciliation);}
  catch(e){setError(e instanceof Error?e.message:"Unable to reconcile stockpile");}finally{setBusy(false);}
 }
 return <section className="operations-intelligence" style={{marginTop:24}}>
  <div className="maintenance-header"><div><p className="eyebrow">M9 / M10 · HAULAGE & MATERIAL CONTROL</p><h2>Haulage cycle & stockpile reconciliation</h2><p className="muted">Approved production shifts feed reviewed haulage cycles and a traceable material movement ledger</p></div><button className="ghost" onClick={()=>void refresh()}>↻ Refresh</button></div>
  {error&&<p className="error banner">{error}</p>}
  <div className="maintenance-metrics">{[[ "Approved cycles",metrics?.approvedCycles??0],[ "Payload tonnes",metrics?.payloadTonnes??0],[ "Average queue (min)",metrics?.averageQueueMinutes??0],[ "Tonnes / cycle hour",metrics?.tonnesPerCycleHour??0]].map(([label,value])=><article className="metric" key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
  <div className="maintenance-grid">
   <form className="panel stack-form maintenance-form" onSubmit={createCycle}><p className="eyebrow">M9 · FLEET HAULAGE</p><h3>Record haulage cycle</h3>
    <input required minLength={2} value={cycle.cycleCode} onChange={e=>setCycle({...cycle,cycleCode:e.target.value})} placeholder="Cycle reference"/>
    <select required value={cycle.shiftId} onChange={e=>{const s=shifts.find(x=>x._id===e.target.value);setCycle({...cycle,shiftId:e.target.value,material:s?.material??cycle.material});}}><option value="">Choose approved shift</option>{shifts.filter(s=>s.status==="approved").map(s=><option key={s._id} value={s._id}>{s.shiftCode} · {s.material}</option>)}</select>
    <select required value={cycle.equipmentId} onChange={e=>setCycle({...cycle,equipmentId:e.target.value})}><option value="">Choose haul truck</option>{eligibleEquipment.map(e=><option key={e._id} value={e._id}>{e.equipmentCode} · {e.name}</option>)}</select>
    <select required value={cycle.operatorId} onChange={e=>setCycle({...cycle,operatorId:e.target.value})}><option value="">Choose active operator</option>{eligibleWorkers.map(w=><option key={w._id} value={w._id}>{w.employeeNumber} · {w.name}</option>)}</select>
    <div className="inline-form maintenance-inline"><input required value={cycle.material} onChange={e=>setCycle({...cycle,material:e.target.value})} placeholder="Material"/><input required type="number" min="0.1" step="0.01" value={cycle.payloadTonnes} onChange={e=>setCycle({...cycle,payloadTonnes:e.target.value})} placeholder="Payload tonnes"/></div>
    <div className="inline-form maintenance-inline"><input required value={cycle.sourceLocation} onChange={e=>setCycle({...cycle,sourceLocation:e.target.value})} placeholder="Loading location"/><input required value={cycle.destinationLocation} onChange={e=>setCycle({...cycle,destinationLocation:e.target.value})} placeholder="Dump location"/></div>
    <label>Loaded at<input required type="datetime-local" value={cycle.loadedAt} onChange={e=>setCycle({...cycle,loadedAt:e.target.value})}/></label><label>Arrived at<input required type="datetime-local" value={cycle.arrivedAt} onChange={e=>setCycle({...cycle,arrivedAt:e.target.value})}/></label><label>Dumped at<input required type="datetime-local" value={cycle.dumpedAt} onChange={e=>setCycle({...cycle,dumpedAt:e.target.value})}/></label>
    <input type="number" min="0" max="1440" value={cycle.queueMinutes} onChange={e=>setCycle({...cycle,queueMinutes:e.target.value})} placeholder="Queue minutes"/><textarea value={cycle.notes} onChange={e=>setCycle({...cycle,notes:e.target.value})} placeholder="Cycle notes"/>
    <button disabled={busy||!eligibleEquipment.length||!eligibleWorkers.length}>Submit haulage cycle</button>
    <p className="security-note">Cycles must belong to an approved shift, a same-site haul truck and active operator. Operator-entered times and payload are not GPS or weighbridge telemetry.</p>
   </form>
   <article className="panel maintenance-register"><div className="panel-head"><div><p className="eyebrow">M9 · REVIEW REGISTER</p><h3>Submitted haulage cycles</h3></div></div><div className="table-list">{cycles.map(item=><div className="maintenance-row" key={item._id}><div className="maintenance-info"><strong>{item.cycleCode} · {item.payloadTonnes} t {item.material}</strong><small>{item.equipmentId?.equipmentCode??"Truck"} · {item.operatorId?.name??"Operator"} · {item.shiftId?.shiftCode??"Shift"}</small><small>{item.sourceLocation} → {item.destinationLocation} · {new Date(item.loadedAt).toLocaleString()}</small><span className={"pill "+(item.status==="approved"?"scheduled":item.status==="rejected"?"overdue":"due_soon")}>{item.status}</span></div>{canManage&&item.status==="submitted"&&<div className="maintenance-actions"><button className="mini-action" disabled={busy} onClick={()=>void review(item,"approve")}>Approve</button><button className="mini-action secondary-action" disabled={busy} onClick={()=>void review(item,"reject")}>Reject</button></div>}</div>)}{cycles.length===0&&<p className="empty">No haulage cycles recorded.</p>}</div></article>
  </div>
  <div className="maintenance-grid" style={{marginTop:18}}>
   <form className="panel stack-form maintenance-form" onSubmit={createMovement}><p className="eyebrow">M10 · MATERIAL LEDGER</p><h3>Record stockpile movement</h3>
    <select required value={movement.siteId} onChange={e=>setMovement({...movement,siteId:e.target.value})}><option value="">Choose site</option>{sites.map(s=><option key={s._id} value={s._id}>{s.siteCode} · {s.name}</option>)}</select>
    <input required minLength={2} value={movement.stockpileCode} onChange={e=>setMovement({...movement,stockpileCode:e.target.value})} placeholder="Stockpile / location code"/>
    <input required minLength={2} value={movement.material} onChange={e=>setMovement({...movement,material:e.target.value})} placeholder="Material"/>
    <select value={movement.movementType} onChange={e=>setMovement({...movement,movementType:e.target.value})}><option value="inbound">Inbound receipt</option><option value="outbound">Outbound dispatch</option><option value="adjustment">Stock adjustment</option></select>
    {movement.movementType==="adjustment"&&<select value={movement.adjustmentDirection} onChange={e=>setMovement({...movement,adjustmentDirection:e.target.value})}><option value="increase">Increase</option><option value="decrease">Decrease</option></select>}
    <input required type="number" min="0.01" step="0.01" value={movement.tonnes} onChange={e=>setMovement({...movement,tonnes:e.target.value})} placeholder="Tonnes"/>
    <label>Occurred at<input required type="datetime-local" value={movement.occurredAt} onChange={e=>setMovement({...movement,occurredAt:e.target.value})}/></label>
    <select value={movement.sourceType} onChange={e=>setMovement({...movement,sourceType:e.target.value,sourceId:""})}><option value="manual">Manual / operator entry</option><option value="haulage_cycle">Approved haulage cycle</option><option value="production_shift">Approved production shift</option></select>
    {movement.sourceType!=="manual"&&<select required value={movement.sourceId} onChange={e=>setMovement({...movement,sourceId:e.target.value})}><option value="">Choose approved source</option>{(movement.sourceType==="haulage_cycle"?cycles.filter(c=>c.status==="approved"):shifts.filter(s=>s.status==="approved")).map(s=><option key={s._id} value={s._id}>{ "cycleCode" in s?s.cycleCode:s.shiftCode }</option>)}</select>}
    <textarea value={movement.notes} onChange={e=>setMovement({...movement,notes:e.target.value})} placeholder="Movement notes / evidence reference"/>
    <button disabled={busy||!sites.length}>Append material movement</button><p className="security-note">The ledger is append-only. Referenced receipts must match approved cycle or shift material and recorded tonnes. Adjustments require an explicit direction.</p>
   </form>
   <article className="panel maintenance-register"><div className="panel-head"><div><p className="eyebrow">M10 · STOCKPILE BALANCE</p><h3>Calculate period reconciliation</h3></div></div>
    <form className="stack-form" onSubmit={runReconciliation}><select required value={recon.siteId} onChange={e=>setRecon({...recon,siteId:e.target.value})}><option value="">Choose site</option>{sites.map(s=><option key={s._id} value={s._id}>{s.siteCode} · {s.name}</option>)}</select><input required value={recon.stockpileCode} onChange={e=>setRecon({...recon,stockpileCode:e.target.value})} placeholder="Stockpile code"/><input required value={recon.material} onChange={e=>setRecon({...recon,material:e.target.value})} placeholder="Material"/><label>From<input required type="datetime-local" value={recon.from} onChange={e=>setRecon({...recon,from:e.target.value})}/></label><label>To<input required type="datetime-local" value={recon.to} onChange={e=>setRecon({...recon,to:e.target.value})}/></label><input type="number" min="0" value={recon.openingTonnes} onChange={e=>setRecon({...recon,openingTonnes:e.target.value})} placeholder="Opening balance (t)"/><button disabled={busy}>Reconcile period</button></form>
    {reconciliation&&<div className="maintenance-metrics"><article className="metric"><span>Opening tonnes</span><strong>{reconciliation.openingTonnes}</strong></article><article className="metric"><span>Inbound</span><strong>{reconciliation.inboundTonnes}</strong></article><article className="metric"><span>Outbound</span><strong>{reconciliation.outboundTonnes}</strong></article><article className="metric"><span>Closing tonnes</span><strong>{reconciliation.closingTonnes}</strong></article><p className={reconciliation.negativeBalance?"error banner":"security-note"}>{reconciliation.negativeBalance?"Calculated balance is negative; investigate the source ledger.":reconciliation.movementCount+" ledger entries included. Calculated balance is not a surveyed stockpile measurement."}</p></div>}
   </article>
  </div>
  <article className="panel maintenance-register" style={{marginTop:18}}><div className="panel-head"><div><p className="eyebrow">APPEND-ONLY LEDGER</p><h3>Recent material movements</h3></div><span className="count">{movements.length} entries</span></div><div className="table-list">{movements.map(item=><div className="list-row" key={item._id}><div><strong>{item.movementCode} · {item.stockpileCode} · {item.material}</strong><small>{item.movementType} {item.adjustmentDirection??""} · {item.tonnes} t · {item.sourceType} · {new Date(item.occurredAt).toLocaleString()}</small></div></div>)}{movements.length===0&&<p className="empty">No material movements recorded.</p>}</div></article>
 </section>;
}
