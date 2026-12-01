import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { MaintenancePlan } from "../models/MaintenancePlan.js";
import { Equipment } from "../models/Equipment.js";
import { recordAudit } from "../services/audit.js";
import { calculateNextMaintenanceDue, getMaintenanceDueState } from "../services/maintenancePlanning.js";
import { authenticate, allowRoles } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createReference } from "../utils/identifiers.js";

export const maintenanceRouter = Router();
maintenanceRouter.use(authenticate);

const createSchema = z.object({
  equipmentId: z.string().refine(Types.ObjectId.isValid),
  title: z.string().trim().min(4).max(180),
  description: z.string().trim().max(3000).optional(),
  maintenanceType: z.enum(["preventive", "inspection", "calibration", "lubrication", "safety_check"]),
  intervalDays: z.coerce.number().int().min(1).max(3650),
  nextDueAt: z.coerce.date()
});
const partsSchema = z.array(z.object({
  partNumber: z.string().trim().max(80).optional(),
  description: z.string().trim().min(2).max(180),
  quantity: z.coerce.number().positive().max(100000),
  unit: z.string().trim().min(1).max(30)
})).max(30);

maintenanceRouter.get("/overview", asyncHandler(async (request, response) => {
  const plans = await MaintenancePlan.find({ organizationId: request.auth!.organizationId }).select("status nextDueAt").lean();
  const summary = plans.reduce((counts, plan) => {
    counts.total += 1;
    counts[getMaintenanceDueState({ nextDueAt: plan.nextDueAt, status: plan.status })] += 1;
    return counts;
  }, { total: 0, overdue: 0, due_soon: 0, scheduled: 0, paused: 0, retired: 0 });
  response.json({ summary, evaluatedAt: new Date().toISOString() });
}));

maintenanceRouter.get("/", asyncHandler(async (request, response) => {
  const page = Math.max(1, Number(request.query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(request.query.pageSize) || 25));
  const filter: Record<string, unknown> = { organizationId: request.auth!.organizationId };
  if (typeof request.query.status === "string") filter.status = request.query.status;
  if (typeof request.query.siteId === "string" && Types.ObjectId.isValid(request.query.siteId)) filter.siteId = request.query.siteId;
  if (typeof request.query.equipmentId === "string" && Types.ObjectId.isValid(request.query.equipmentId)) filter.equipmentId = request.query.equipmentId;
  const [records, total] = await Promise.all([
    MaintenancePlan.find(filter).sort({ nextDueAt: 1 }).skip((page - 1) * pageSize).limit(pageSize)
      .populate("equipmentId", "equipmentCode name category status operatingHours")
      .populate("siteId", "siteCode name").populate("history.performedBy", "name").lean(),
    MaintenancePlan.countDocuments(filter)
  ]);
  const items = records.map((plan) => ({
    ...plan,
    dueState: getMaintenanceDueState({ nextDueAt: plan.nextDueAt, status: plan.status })
  }));
  response.json({ items, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}));

maintenanceRouter.post("/", allowRoles("owner", "admin", "supervisor"), asyncHandler(async (request, response) => {
  const parsed = createSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const equipment = await Equipment.findOne({
    _id: parsed.data.equipmentId,
    organizationId: request.auth!.organizationId
  }).select("_id siteId");
  if (!equipment) {
    response.status(400).json({ error: { code: "INVALID_EQUIPMENT_SCOPE", message: "Equipment must belong to your organization" } });
    return;
  }
  const item = await MaintenancePlan.create({
    ...parsed.data,
    planCode: createReference("MNT"),
    organizationId: request.auth!.organizationId,
    siteId: equipment.siteId,
    createdBy: request.auth!.userId,
    updatedBy: request.auth!.userId
  });
  await recordAudit({
    organizationId: request.auth!.organizationId,
    actorId: request.auth!.userId,
    action: "maintenance_plan.created",
    entityType: "MaintenancePlan",
    entityId: item._id,
    metadata: { planCode: item.planCode, equipmentId: equipment._id.toString(), nextDueAt: item.nextDueAt.toISOString() }
  });
  response.status(201).json({ item: { ...item.toObject(), dueState: getMaintenanceDueState({ nextDueAt: item.nextDueAt, status: item.status }) } });
}));

maintenanceRouter.patch("/:id/status", allowRoles("owner", "admin", "supervisor"), asyncHandler(async (request, response) => {
  const id = String(request.params.id);
  if (!Types.ObjectId.isValid(id)) {
    response.status(400).json({ error: { code: "INVALID_ID", message: "Maintenance plan id is invalid" } });
    return;
  }
  const parsed = z.object({ status: z.enum(["active", "paused", "retired"]) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const item = await MaintenancePlan.findOne({ _id: id, organizationId: request.auth!.organizationId });
  if (!item) {
    response.status(404).json({ error: { code: "PLAN_NOT_FOUND", message: "Maintenance plan not found" } });
    return;
  }
  if (item.status === "retired" && parsed.data.status !== "retired") {
    response.status(409).json({ error: { code: "PLAN_RETIRED", message: "Retired maintenance plans cannot be reactivated" } });
    return;
  }
  item.status = parsed.data.status;
  item.updatedBy = new Types.ObjectId(request.auth!.userId);
  await item.save();
  await recordAudit({ organizationId: request.auth!.organizationId, actorId: request.auth!.userId, action: "maintenance_plan.status_changed", entityType: "MaintenancePlan", entityId: item._id, metadata: { status: item.status } });
  response.json({ item: { ...item.toObject(), dueState: getMaintenanceDueState({ nextDueAt: item.nextDueAt, status: item.status }) } });
}));

maintenanceRouter.patch("/:id/complete", allowRoles("owner", "admin", "supervisor"), asyncHandler(async (request, response) => {
  const id = String(request.params.id);
  if (!Types.ObjectId.isValid(id)) {
    response.status(400).json({ error: { code: "INVALID_ID", message: "Maintenance plan id is invalid" } });
    return;
  }
  const parsed = z.object({
    performedAt: z.coerce.date().optional(),
    operatingHours: z.coerce.number().min(0).optional(),
    laborMinutes: z.coerce.number().int().min(0).max(100000).optional(),
    completionNotes: z.string().trim().min(8).max(3000),
    partsUsed: partsSchema.default([])
  }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const item = await MaintenancePlan.findOne({ _id: id, organizationId: request.auth!.organizationId });
  if (!item) {
    response.status(404).json({ error: { code: "PLAN_NOT_FOUND", message: "Maintenance plan not found" } });
    return;
  }
  if (item.status !== "active") {
    response.status(409).json({ error: { code: "PLAN_NOT_ACTIVE", message: "Only active maintenance plans can be completed" } });
    return;
  }
  const equipment = await Equipment.findOne({ _id: item.equipmentId, organizationId: request.auth!.organizationId });
  if (!equipment) {
    response.status(404).json({ error: { code: "EQUIPMENT_NOT_FOUND", message: "Linked equipment no longer exists in this organization" } });
    return;
  }
  const performedAt = parsed.data.performedAt ?? new Date();
  if (performedAt.getTime() > Date.now()) {
    response.status(400).json({ error: { code: "INVALID_PERFORMED_AT", message: "Maintenance completion cannot be dated in the future" } });
    return;
  }
  if (parsed.data.operatingHours !== undefined && parsed.data.operatingHours < equipment.operatingHours) {
    response.status(400).json({ error: { code: "OPERATING_HOURS_REGRESSION", message: "Recorded operating hours cannot be lower than the equipment's current reading" } });
    return;
  }
  item.history.push({
    performedAt,
    performedBy: new Types.ObjectId(request.auth!.userId),
    operatingHours: parsed.data.operatingHours,
    laborMinutes: parsed.data.laborMinutes,
    completionNotes: parsed.data.completionNotes,
    partsUsed: parsed.data.partsUsed
  });
  item.lastPerformedAt = performedAt;
  item.nextDueAt = calculateNextMaintenanceDue(performedAt, item.intervalDays);
  item.updatedBy = new Types.ObjectId(request.auth!.userId);
  await item.save();

  const equipmentUpdate: Record<string, unknown> = { nextMaintenanceAt: item.nextDueAt, updatedBy: request.auth!.userId };
  if (parsed.data.operatingHours !== undefined) equipmentUpdate.operatingHours = parsed.data.operatingHours;
  await Equipment.updateOne({ _id: equipment._id, organizationId: request.auth!.organizationId }, { $set: equipmentUpdate });
  await recordAudit({
    organizationId: request.auth!.organizationId,
    actorId: request.auth!.userId,
    action: "maintenance_plan.completed",
    entityType: "MaintenancePlan",
    entityId: item._id,
    metadata: { planCode: item.planCode, performedAt: performedAt.toISOString(), nextDueAt: item.nextDueAt.toISOString(), partsCount: parsed.data.partsUsed.length }
  });
  response.json({ item: { ...item.toObject(), dueState: getMaintenanceDueState({ nextDueAt: item.nextDueAt, status: item.status }) } });
}));
