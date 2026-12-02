import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { HaulageCycle } from "../models/HaulageCycle.js";
import { ProductionShift } from "../models/ProductionShift.js";
import { Equipment } from "../models/Equipment.js";
import { Worker } from "../models/Worker.js";
import { recordAudit } from "../services/audit.js";
import { calculateHaulageMetrics } from "../services/haulageIntelligence.js";
import { authenticate, allowRoles } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const haulageRouter = Router();
haulageRouter.use(authenticate);
const createSchema = z.object({
  cycleCode: z.string().trim().min(2).max(40),
  shiftId: z.string().refine(Types.ObjectId.isValid),
  equipmentId: z.string().refine(Types.ObjectId.isValid),
  operatorId: z.string().refine(Types.ObjectId.isValid),
  material: z.string().trim().min(2).max(120),
  sourceLocation: z.string().trim().min(2).max(120),
  destinationLocation: z.string().trim().min(2).max(120),
  payloadTonnes: z.coerce.number().positive().max(100000),
  loadedAt: z.coerce.date(),
  arrivedAt: z.coerce.date(),
  dumpedAt: z.coerce.date(),
  queueMinutes: z.coerce.number().min(0).max(1440).default(0),
  notes: z.string().trim().max(2000).optional()
}).superRefine((value, ctx) => {
  if (value.arrivedAt <= value.loadedAt || value.dumpedAt < value.arrivedAt) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dumpedAt"], message: "Cycle timestamps must be load → arrival → dump" });
  if (value.dumpedAt.getTime() - value.loadedAt.getTime() > 24 * 60 * 60 * 1000) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dumpedAt"], message: "A haulage cycle cannot exceed 24 hours" });
});
haulageRouter.get("/summary", asyncHandler(async (request, response) => {
  const from = request.query.from ? new Date(String(request.query.from)) : new Date(Date.now() - 30 * 86400000);
  const to = request.query.to ? new Date(String(request.query.to)) : new Date();
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from || to.getTime() - from.getTime() > 366 * 86400000) {
    response.status(400).json({ error: { code: "INVALID_DATE_RANGE", message: "Provide a positive date range no longer than 366 days" } }); return;
  }
  const filter: Record<string, unknown> = { organizationId: request.auth!.organizationId, status: "approved", loadedAt: { $gte: from, $lt: to } };
  if (typeof request.query.siteId === "string") {
    if (!Types.ObjectId.isValid(request.query.siteId)) { response.status(400).json({ error: { code: "INVALID_SITE_ID", message: "Site id is invalid" } }); return; }
    filter.siteId = request.query.siteId;
  }
  const cycles = await HaulageCycle.find(filter).select("loadedAt arrivedAt dumpedAt queueMinutes payloadTonnes").sort({ loadedAt: 1 }).limit(5001).lean();
  response.json({ metrics: calculateHaulageMetrics(cycles.slice(0, 5000)), sourceCount: cycles.length, truncated: cycles.length > 5000, period: { from: from.toISOString(), to: to.toISOString() }, note: "Metrics use approved operator-recorded haulage cycles, not GPS, weighbridge, fuel or dispatch telemetry." });
}));
haulageRouter.get("/", asyncHandler(async (request, response) => {
  const page = Math.max(1, Number(request.query.page) || 1), pageSize = Math.min(100, Math.max(1, Number(request.query.pageSize) || 25));
  const filter: Record<string, unknown> = { organizationId: request.auth!.organizationId };
  if (typeof request.query.siteId === "string" && Types.ObjectId.isValid(request.query.siteId)) filter.siteId = request.query.siteId;
  if (typeof request.query.status === "string") filter.status = request.query.status;
  const [items, total] = await Promise.all([
    HaulageCycle.find(filter).sort({ loadedAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).populate("siteId", "siteCode name").populate("shiftId", "shiftCode shiftType").populate("equipmentId", "equipmentCode name").populate("operatorId", "employeeNumber name").populate("createdBy", "name").populate("reviewedBy", "name").lean(),
    HaulageCycle.countDocuments(filter)
  ]);
  response.json({ items, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}));
haulageRouter.post("/", allowRoles("owner", "admin", "supervisor", "operator"), asyncHandler(async (request, response) => {
  const parsed = createSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } }); return; }
  const org = request.auth!.organizationId;
  const [shift, equipment, worker] = await Promise.all([
    ProductionShift.findOne({ _id: parsed.data.shiftId, organizationId: org, status: "approved" }).select("_id siteId startedAt endedAt material workerIds"),
    Equipment.findOne({ _id: parsed.data.equipmentId, organizationId: org, category: "haul_truck", status: { $in: ["available", "operating"] } }).select("_id siteId status"),
    Worker.findOne({ _id: parsed.data.operatorId, organizationId: org, status: "active" }).select("_id siteId")
  ]);
  if (!shift || !equipment || !worker || !equipment.siteId.equals(shift.siteId) || !worker.siteId.equals(shift.siteId) || !shift.workerIds.some(id => id.toString() === worker._id.toString())) {
    response.status(400).json({ error: { code: "REFERENCE_SCOPE_INVALID", message: "An approved shift, available/operating same-site haul truck and active operator assigned to that shift are required" } }); return;
  }
  if (parsed.data.loadedAt < shift.startedAt || parsed.data.dumpedAt > shift.endedAt) {
    response.status(400).json({ error: { code: "CYCLE_OUTSIDE_SHIFT", message: "Haulage cycle must fall within its approved production shift" } }); return;
  }
  if (parsed.data.material.toLowerCase() !== shift.material.toLowerCase()) {
    response.status(400).json({ error: { code: "MATERIAL_MISMATCH", message: "Cycle material must match the approved shift material" } }); return;
  }
  const item = await HaulageCycle.create({ ...parsed.data, cycleCode: parsed.data.cycleCode.toUpperCase(), siteId: shift.siteId, organizationId: org, createdBy: request.auth!.userId });
  await recordAudit({ organizationId: org, actorId: request.auth!.userId, action: "haulage_cycle.submitted", entityType: "HaulageCycle", entityId: item._id, metadata: { cycleCode: item.cycleCode, shiftId: shift._id, payloadTonnes: item.payloadTonnes } });
  response.status(201).json({ item });
}));
haulageRouter.patch("/:id/review", allowRoles("owner", "admin", "supervisor"), asyncHandler(async (request, response) => {
  const id = String(request.params.id);
  if (!Types.ObjectId.isValid(id)) { response.status(400).json({ error: { code: "INVALID_ID", message: "Haulage cycle id is invalid" } }); return; }
  const parsed = z.object({ decision: z.enum(["approve", "reject"]), reason: z.string().trim().min(8).max(1000).optional() }).superRefine((value, ctx) => { if (value.decision === "reject" && !value.reason) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["reason"], message: "A rejection reason of at least 8 characters is required" }); }).safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } }); return; }
  const item = await HaulageCycle.findOne({ _id: id, organizationId: request.auth!.organizationId });
  if (!item) { response.status(404).json({ error: { code: "CYCLE_NOT_FOUND", message: "Haulage cycle not found" } }); return; }
  if (item.status !== "submitted") { response.status(409).json({ error: { code: "INVALID_TRANSITION", message: "Only submitted cycles can be reviewed" } }); return; }
  if (item.createdBy.toString() === request.auth!.userId) { response.status(403).json({ error: { code: "INDEPENDENT_REVIEW_REQUIRED", message: "The cycle creator cannot review their own record" } }); return; }
  item.status = parsed.data.decision === "approve" ? "approved" : "rejected";
  item.reviewedBy = new Types.ObjectId(request.auth!.userId);
  item.reviewedAt = new Date();
  item.rejectionReason = parsed.data.decision === "reject" ? parsed.data.reason : undefined;
  await item.save();
  await recordAudit({ organizationId: request.auth!.organizationId, actorId: request.auth!.userId, action: "haulage_cycle.reviewed", entityType: "HaulageCycle", entityId: item._id, metadata: { decision: parsed.data.decision, cycleCode: item.cycleCode } });
  response.json({ item });
}));
