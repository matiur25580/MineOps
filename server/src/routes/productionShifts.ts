import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { ProductionShift } from "../models/ProductionShift.js";
import { MineSite } from "../models/MineSite.js";
import { Worker } from "../models/Worker.js";
import { Equipment } from "../models/Equipment.js";
import { recordAudit } from "../services/audit.js";
import { calculateShiftMetrics } from "../services/productionIntelligence.js";
import { authenticate, allowRoles } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
export const productionShiftsRouter = Router();
productionShiftsRouter.use(authenticate);
const equipmentHours = z.object({ equipmentId: z.string().refine(Types.ObjectId.isValid), operatingHours: z.number().min(0).max(24), idleHours: z.number().min(0).max(24), downtimeHours: z.number().min(0).max(24) });
const createSchema = z.object({
  shiftCode: z.string().trim().min(2).max(40), siteId: z.string().refine(Types.ObjectId.isValid),
  shiftType: z.enum(["day", "night"]), startedAt: z.coerce.date(), endedAt: z.coerce.date(),
  material: z.string().trim().min(2).max(120), tonnesProduced: z.number().min(0).max(100000000),
  workerIds: z.array(z.string().refine(Types.ObjectId.isValid)).min(1).max(200),
  equipmentHours: z.array(equipmentHours).max(100).default([]), notes: z.string().trim().max(3000).optional()
}).superRefine((value, ctx) => {
  if (value.endedAt <= value.startedAt) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endedAt"], message: "Shift end must be after shift start" });
  if (value.endedAt.getTime() - value.startedAt.getTime() > 24 * 60 * 60 * 1000) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endedAt"], message: "A shift cannot exceed 24 hours" });
  if (new Set(value.workerIds).size !== value.workerIds.length) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["workerIds"], message: "Worker list contains duplicates" });
  if (new Set(value.equipmentHours.map(item => item.equipmentId)).size !== value.equipmentHours.length) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["equipmentHours"], message: "Equipment list contains duplicates" });
  const duration = (value.endedAt.getTime() - value.startedAt.getTime()) / 3600000;
  value.equipmentHours.forEach((item, index) => { if (item.operatingHours + item.idleHours + item.downtimeHours > duration + 0.01) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["equipmentHours", index], message: "Tracked equipment hours cannot exceed shift duration" }); });
});
productionShiftsRouter.get("/summary", asyncHandler(async (req, res) => {
  const org = req.auth!.organizationId;
  const from = req.query.from ? new Date(String(req.query.from)) : new Date(Date.now() - 30 * 86400000);
  const to = req.query.to ? new Date(String(req.query.to)) : new Date();
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) { res.status(400).json({ error: { code: "INVALID_DATE_RANGE", message: "A valid positive date range is required" } }); return; }
  const items = await ProductionShift.find({ organizationId: org, status: "approved", startedAt: { $gte: from, $lt: to } }).select("startedAt endedAt tonnesProduced equipmentHours material siteId").lean();
  const summary = { approvedShifts: items.length, tonnesProduced: items.reduce((sum, item) => sum + item.tonnesProduced, 0), operatingHours: items.reduce((sum, item) => sum + item.equipmentHours.reduce((s, e) => s + e.operatingHours, 0), 0), idleHours: items.reduce((sum, item) => sum + item.equipmentHours.reduce((s, e) => s + e.idleHours, 0), 0), downtimeHours: items.reduce((sum, item) => sum + item.equipmentHours.reduce((s, e) => s + e.downtimeHours, 0), 0) };
  res.json({ summary, note: "Metrics use approved, operator-entered shift records only; they are not calibrated production telemetry or payroll records.", from: from.toISOString(), to: to.toISOString() });
}));
productionShiftsRouter.get("/", asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1), pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));
  const filter: Record<string, unknown> = { organizationId: req.auth!.organizationId };
  if (typeof req.query.siteId === "string") filter.siteId = req.query.siteId;
  if (typeof req.query.status === "string") filter.status = req.query.status;
  const [items, total] = await Promise.all([ProductionShift.find(filter).sort({ startedAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).populate("siteId", "siteCode name").populate("workerIds", "employeeNumber name jobTitle").populate("equipmentHours.equipmentId", "equipmentCode name").populate("createdBy", "name").populate("reviewedBy", "name").lean(), ProductionShift.countDocuments(filter)]);
  res.json({ items, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}));
productionShiftsRouter.post("/", allowRoles("owner", "admin", "supervisor", "operator"), asyncHandler(async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } }); return; }
  const org = req.auth!.organizationId, site = await MineSite.findOne({ _id: parsed.data.siteId, organizationId: org }).select("_id");
  const [workers, equipment] = await Promise.all([
    Worker.find({ _id: { $in: parsed.data.workerIds }, organizationId: org, siteId: parsed.data.siteId, status: "active" }).select("_id").lean(),
    parsed.data.equipmentHours.length ? Equipment.find({ _id: { $in: parsed.data.equipmentHours.map(item => item.equipmentId) }, organizationId: org, siteId: parsed.data.siteId }).select("_id").lean() : Promise.resolve([])
  ]);
  if (!site || workers.length !== parsed.data.workerIds.length || equipment.length !== parsed.data.equipmentHours.length) { res.status(400).json({ error: { code: "REFERENCE_SCOPE_INVALID", message: "Site, active workers and equipment must belong to the selected organization and site" } }); return; }
  const item = await ProductionShift.create({ ...parsed.data, shiftCode: parsed.data.shiftCode.toUpperCase(), organizationId: org, createdBy: req.auth!.userId });
  await recordAudit({ organizationId: org, actorId: req.auth!.userId, action: "production_shift.created", entityType: "ProductionShift", entityId: item._id, metadata: { shiftCode: item.shiftCode, siteId: item.siteId, tonnesProduced: item.tonnesProduced } });
  res.status(201).json({ item });
}));
productionShiftsRouter.patch("/:id/submit", allowRoles("owner", "admin", "supervisor", "operator"), asyncHandler(async (req, res) => {
  if (!Types.ObjectId.isValid(String(req.params.id))) { res.status(400).json({ error: { code: "INVALID_ID", message: "Shift id is invalid" } }); return; }
  const item = await ProductionShift.findOne({ _id: req.params.id, organizationId: req.auth!.organizationId });
  if (!item) { res.status(404).json({ error: { code: "SHIFT_NOT_FOUND", message: "Shift not found" } }); return; }
  if (!["draft", "rejected"].includes(item.status)) { res.status(409).json({ error: { code: "INVALID_STATUS_TRANSITION", message: "Only draft or rejected shifts can be submitted" } }); return; }
  item.status = "submitted"; item.rejectionReason = undefined; await item.save();
  await recordAudit({ organizationId: req.auth!.organizationId, actorId: req.auth!.userId, action: "production_shift.submitted", entityType: "ProductionShift", entityId: item._id });
  res.json({ item });
}));
productionShiftsRouter.patch("/:id/review", allowRoles("owner", "admin", "supervisor"), asyncHandler(async (req, res) => {
  if (!Types.ObjectId.isValid(String(req.params.id))) { res.status(400).json({ error: { code: "INVALID_ID", message: "Shift id is invalid" } }); return; }
  const parsed = z.object({ decision: z.enum(["approve", "reject"]), reason: z.string().trim().min(8).max(1000).optional() }).superRefine((value, ctx) => { if (value.decision === "reject" && !value.reason) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["reason"], message: "A rejection reason is required" }); }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } }); return; }
  const item = await ProductionShift.findOne({ _id: req.params.id, organizationId: req.auth!.organizationId });
  if (!item) { res.status(404).json({ error: { code: "SHIFT_NOT_FOUND", message: "Shift not found" } }); return; }
  if (item.status !== "submitted") { res.status(409).json({ error: { code: "INVALID_STATUS_TRANSITION", message: "Only submitted shifts can be reviewed" } }); return; }
  if (item.createdBy.toString() === req.auth!.userId) { res.status(403).json({ error: { code: "INDEPENDENT_REVIEW_REQUIRED", message: "The shift creator cannot approve or reject their own shift" } }); return; }
  item.status = parsed.data.decision === "approve" ? "approved" : "rejected";
  item.rejectionReason = parsed.data.decision === "reject" ? parsed.data.reason : undefined;
  item.reviewedBy = new Types.ObjectId(req.auth!.userId); item.reviewedAt = new Date(); await item.save();
  await recordAudit({ organizationId: req.auth!.organizationId, actorId: req.auth!.userId, action: "production_shift.reviewed", entityType: "ProductionShift", entityId: item._id, metadata: { decision: parsed.data.decision, reason: parsed.data.reason } });
  res.json({ item });
}));
