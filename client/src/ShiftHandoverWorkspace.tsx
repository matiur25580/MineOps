import { useCallback, useEffect, useState, type FormEvent } from "react";

type Site = { _id: string; siteCode: string; name: string };
type Supervisor = { _id: string; name: string; email: string; role: string };
type Ref = { recordId: string; reference: string; status: string; summary: string };
type Handover = {
  _id: string; shiftCode: string; shiftType: string; startedAt: string; endedAt: string; status: string;
  siteId: Site | string; outgoingSupervisorId: Supervisor | string; incomingSupervisorId: Supervisor | string;
  respondedBy?: Supervisor; respondedAt?: string; returnReason?: string; handoverNotes: string;
  snapshot: { openHazards: Ref[]; correctiveActions: Ref[]; equipmentDowntime: Ref[]; activeMaintenance: Ref[]; environmentalExceptions: Ref[] };
};
const API = `${import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1"}`.replace(/\/$/, "");
async function request<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(API + path, { ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...init.headers } });
  const data = await response.json() as T & { error?: { message?: string; code?: string } };
  if (!response.ok) throw new Error(data.error?.message ?? data.error?.code ?? "Request failed");
  return data;
}
export function ShiftHandoverWorkspace({ token, sites }: { token: string; sites: Site[] }) {
  const [items, setItems] = useState<Handover[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [form, setForm] = useState({ siteId: "", shiftCode: "", shiftType: "day", startedAt: "", endedAt: "", outgoingSupervisorId: "", incomingSupervisorId: "", handoverNotes: "" });
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const [handoverResult, supervisorResult] = await Promise.all([
      request<{ items: Handover[] }>("/shift-handovers?pageSize=50", token),
      request<{ items: Supervisor[] }>("/shift-handovers/supervisors", token)
    ]);
    setItems(handoverResult.items); setSupervisors(supervisorResult.items);
  }, [token]);
  useEffect(() => { void load().catch(e => setErrors(e instanceof Error ? e.message : "Unable to load handovers")); }, [load]);
  async function create(event: FormEvent) {
    event.preventDefault(); setBusy(true); setErrors("");
    try {
      await request("/shift-handovers", token, { method: "POST", body: JSON.stringify({
        ...form, startedAt: new Date(form.startedAt).toISOString(), endedAt: new Date(form.endedAt).toISOString()
      }) });
      setForm({ ...form, shiftCode: "", startedAt: "", endedAt: "", handoverNotes: "" }); await load();
    } catch (e) { setErrors(e instanceof Error ? e.message : "Could not create handover"); }
    finally { setBusy(false); }
  }
  async function respond(id: string, decision: "acknowledge" | "return_for_clarification") {
    setBusy(true); setErrors("");
    try {
      await request(`/shift-handovers/${id}/acknowledgement`, token, { method: "PATCH", body: JSON.stringify({ decision, reason: reasons[id] ?? undefined }) });
      await load();
    } catch (e) { setErrors(e instanceof Error ? e.message : "Could not update handover"); }
    finally { setBusy(false); }
  }
  function group(title: string, records: Ref[]) {
    return <div className="handover-snapshot-group"><strong>{title} · {records.length}</strong>{records.slice(0, 12).map(record => <small key={record.recordId}>{record.reference} · {record.summary} · {record.status}</small>)}{records.length > 12 && <small>+ {records.length - 12} more in the snapshot</small>}</div>;
  }
  return <section className="panel" aria-labelledby="shift-handover-title">
    <div className="panel-head"><div><p className="eyebrow">SHIFT CONTINUITY & GOVERNANCE</p><h2 id="shift-handover-title">Shift handover register</h2></div><span className="count">{items.length} records</span></div>
    <p className="muted">Each handover captures a point-in-time operational snapshot. The designated incoming supervisor must acknowledge it or return it with a reason.</p>
    <form className="stack-form handover-form" onSubmit={create}>
      <div className="inline-form">
        <select required value={form.siteId} onChange={e => setForm({ ...form, siteId: e.target.value })}><option value="">Choose mine site</option>{sites.map(site => <option key={site._id} value={site._id}>{site.siteCode} · {site.name}</option>)}</select>
        <input required minLength={2} maxLength={40} value={form.shiftCode} onChange={e => setForm({ ...form, shiftCode: e.target.value })} placeholder="Shift code e.g. NIGHT-2026-12-03" />
        <select value={form.shiftType} onChange={e => setForm({ ...form, shiftType: e.target.value })}><option value="day">Day shift</option><option value="night">Night shift</option></select>
      </div>
      <div className="inline-form">
        <label>Started at<input required type="datetime-local" value={form.startedAt} onChange={e => setForm({ ...form, startedAt: e.target.value })} /></label>
        <label>Ended at<input required type="datetime-local" value={form.endedAt} onChange={e => setForm({ ...form, endedAt: e.target.value })} /></label>
      </div>
      <div className="inline-form">
        <label>Outgoing supervisor<select required value={form.outgoingSupervisorId} onChange={e => setForm({ ...form, outgoingSupervisorId: e.target.value })}><option value="">Select outgoing</option>{supervisors.map(person => <option key={person._id} value={person._id}>{person.name} · {person.role}</option>)}</select></label>
        <label>Incoming supervisor<select required value={form.incomingSupervisorId} onChange={e => setForm({ ...form, incomingSupervisorId: e.target.value })}><option value="">Select incoming</option>{supervisors.map(person => <option key={person._id} value={person._id}>{person.name} · {person.role}</option>)}</select></label>
      </div>
      <label>Handover notes<textarea maxLength={3000} value={form.handoverNotes} onChange={e => setForm({ ...form, handoverNotes: e.target.value })} placeholder="Outstanding operational context and immediate attention points" /></label>
      <button disabled={busy || !sites.length || supervisors.length < 2}>Create handover snapshot</button>
      {supervisors.length < 2 && <p className="empty">At least two active supervisors must be available in this organization.</p>}
    </form>
    {errors && <p className="error" role="alert">{errors}</p>}
    <div className="table-list">{items.map(item => {
      const site = typeof item.siteId === "object" ? item.siteId : undefined;
      const incoming = typeof item.incomingSupervisorId === "object" ? item.incomingSupervisorId : undefined;
      const outgoing = typeof item.outgoingSupervisorId === "object" ? item.outgoingSupervisorId : undefined;
      return <article className="handover-card" key={item._id}>
        <div className="panel-head"><div><strong>{item.shiftCode} · {site?.name ?? "Mine site"}</strong><small>{item.shiftType} shift · {new Date(item.startedAt).toLocaleString()} – {new Date(item.endedAt).toLocaleString()}</small></div><span className={"pill " + item.status}>{item.status.replaceAll("_", " ")}</span></div>
        <small>Outgoing: {outgoing?.name ?? "Supervisor"} → Incoming: {incoming?.name ?? "Supervisor"}</small>
        {item.handoverNotes && <p>{item.handoverNotes}</p>}
        <div className="handover-snapshot">
          {group("Open hazards", item.snapshot.openHazards)}
          {group("Corrective actions", item.snapshot.correctiveActions)}
          {group("Equipment downtime", item.snapshot.equipmentDowntime)}
          {group("Active maintenance", item.snapshot.activeMaintenance)}
          {group("Environmental exceptions", item.snapshot.environmentalExceptions)}
        </div>
        {item.returnReason && <p className="error">Returned: {item.returnReason}</p>}
        {item.status === "pending_acknowledgement" && <div className="handover-response">
          <input minLength={8} maxLength={1500} aria-label="Clarification reason" value={reasons[item._id] ?? ""} onChange={e => setReasons({ ...reasons, [item._id]: e.target.value })} placeholder="Reason required only when returning for clarification" />
          <button disabled={busy} onClick={() => void respond(item._id, "acknowledge")}>Acknowledge</button>
          <button className="secondary-action" disabled={busy || (reasons[item._id] ?? "").trim().length < 8} onClick={() => void respond(item._id, "return_for_clarification")}>Return for clarification</button>
        </div>}
      </article>;
    })}{items.length === 0 && <p className="empty">No shift handovers have been recorded.</p>}</div>
  </section>;
}
