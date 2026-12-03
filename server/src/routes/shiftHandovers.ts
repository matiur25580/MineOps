import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { MineSite } from "../models/MineSite.js";
import { User } from "../models/User.js";
import { HazardReport } from "../models/HazardReport.js";
import { CorrectiveAction } from "../models/CorrectiveAction.js";
import { Equipment } from "../models/Equipment.js";
import { MaintenancePlan } from "../models/MaintenancePlan.js";
import { EnvironmentalSample } from "../models/EnvironmentalSample.js";
import { ShiftHandover } from "../models/ShiftHandover.js";
import { ShiftHandoverEvent } from "../models/ShiftHandoverEvent.js";
import { recordAudit } from "../services/audit.js";
import { canAcknowledgeHandover, isOpenCorrectiveAction, isUnresolvedHazard, isValidShiftWindow } from "../services/shiftHandoverPolicy.js";
import { authenticate, allowRoles } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const shiftHandoversRouter = Router();
shiftHandoversRouter.use(authenticate);

const evidenceSchema = z.object({
  label: z.string().trim().min(2).max(120),
  referenceId: z.string().trim().min(3).max(180).regex(/^[A-Za-z0-9._:-]+$/)
});
const createSchema = z.object({
  siteId: z.string().refine(Types.ObjectId.isValid),
  shiftCode: z.string().trim().min(2).max(40),
  shiftType: z.enum(["day", "night"]),
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date(),
  outgoingSupervisorId: z.string().refine(Types.ObjectId.isValid),
  incomingSupervisorId: z.string().refine(Types.ObjectId.isValid),
  handoverNotes: z.string().trim().max(3000).default(""),
  evidenceReferences: z.array(evidenceSchema).max(20).default([])
}).superRefine((value, context) => {
  if (!isValidShiftWindow(value.startedAt, value.endedAt)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["endedAt"], message: "Shift window must be positive and no longer than 24 hours" });
  }
  if (value.outgoingSupervisorId === value.incomingSupervisorId) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["incomingSupervisorId"], message: "Outgoing and incoming supervisors must be different people" });
  }
});

shiftHandoversRouter.get("/supervisors", asyncHandler(async (request, response) => {
  const items = await User.find({
    organizationId: request.auth!.organizationId,
    active: true,
    role: { $in: ["owner", "admin", "supervisor"] }
  }).select("name email role").sort({ name: 1 }).limit(100).lean();
  response.json({ items });
}));

shiftHandoversRouter.get("/supervisors", allowRoles("owner", "admin", "supervisor"), asyncHandler(async (request, response) => {
  const items = await User.find({
    organizationId: request.auth!.organizationId,
    active: true,
    role: { $in: ["owner", "admin", "supervisor"] }
  }).select("name email role").sort({ name: 1 }).limit(200).lean();
  response.json({ items });
}));

shiftHandoversRouter.get("/", asyncHandler(async (request, response) => {
  const parsed = z.object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(["pending_acknowledgement", "acknowledged", "returned_for_clarification"]).optional(),
    siteId: z.string().refine(Types.ObjectId.isValid).optional()
  }).safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const { page, pageSize, status, siteId } = parsed.data;
  const filter: Record<string, unknown> = { organizationId: request.auth!.organizationId };
  if (status) filter.status = status;
  if (siteId) filter.siteId = siteId;
  const [items, total] = await Promise.all([
    ShiftHandover.find(filter).sort({ startedAt: -1 }).skip((page - 1) * pageSize).limit(pageSize)
      .populate("siteId", "siteCode name")
      .populate("outgoingSupervisorId", "name email")
      .populate("incomingSupervisorId", "name email")
      .populate("respondedBy", "name email").lean(),
    ShiftHandover.countDocuments(filter)
  ]);
  response.json({ items, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}));

shiftHandoversRouter.post("/", allowRoles("owner", "admin", "supervisor"), asyncHandler(async (request, response) => {
  const parsed = createSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const data = parsed.data;
  const [site, supervisors] = await Promise.all([
    MineSite.findOne({ _id: data.siteId, organizationId: request.auth!.organizationId }).select("_id"),
    User.find({
      _id: { $in: [data.outgoingSupervisorId, data.incomingSupervisorId] },
      organizationId: request.auth!.organizationId,
      active: true,
      role: { $in: ["owner", "admin", "supervisor"] }
    }).select("_id")
  ]);
  if (!site) {
    response.status(400).json({ error: { code: "INVALID_SITE_SCOPE", message: "Site must belong to your organization" } });
    return;
  }
  if (supervisors.length !== 2) {
    response.status(400).json({ error: { code: "INVALID_SUPERVISOR_SCOPE", message: "Both supervisors must be active members of your organization" } });
    return;
  }
  const siteScope = { organizationId: request.auth!.organizationId, siteId: site._id };
  const [hazards, actions, equipment, maintenance, environmental] = await Promise.all([
    HazardReport.find({ ...siteScope, status: { $nin: ["resolved", "closed"] } }).select("_id hazardNumber title status severity").sort({ severity: -1 }).limit(250).lean(),
    CorrectiveAction.find({ ...siteScope, status: { $in: ["open", "in_progress", "pending_verification"] } }).select("_id actionNumber title status priority dueAt").sort({ dueAt: 1 }).limit(250).lean(),
    Equipment.find({ ...siteScope, status: { $in: ["maintenance", "out_of_service"] } }).select("_id equipmentCode name status criticality").sort({ criticality: -1 }).limit(250).lean(),
    MaintenancePlan.find({ ...siteScope, status: "active" }).select("_id planCode title status nextDueAt").sort({ nextDueAt: 1 }).limit(250).lean(),
    EnvironmentalSample.find({ ...siteScope, assessment: { $in: ["above_maximum", "below_minimum"] }, sampledAt: { $lte: data.endedAt } }).select("_id sampleNumber metricType assessment sampledAt").sort({ sampledAt: -1 }).limit(250).lean()
  ]);
  const item = await ShiftHandover.create({
    organizationId: request.auth!.organizationId,
    siteId: site._id,
    shiftCode: data.shiftCode.toUpperCase(),
    shiftType: data.shiftType,
    startedAt: data.startedAt,
    endedAt: data.endedAt,
    outgoingSupervisorId: data.outgoingSupervisorId,
    incomingSupervisorId: data.incomingSupervisorId,
    handoverNotes: data.handoverNotes,
    evidenceReferences: data.evidenceReferences,
    snapshot: {
      openHazards: hazards.map((x) => ({ recordId: x._id, reference: x.hazardNumber, status: x.status, summary: x.title })),
      correctiveActions: actions.map((x) => ({ recordId: x._id, reference: x.actionNumber, status: x.status, summary: x.title })),
      equipmentDowntime: equipment.map((x) => ({ recordId: x._id, reference: x.equipmentCode, status: x.status, summary: x.name })),
      activeMaintenance: maintenance.map((x) => ({ recordId: x._id, reference: x.planCode, status: x.status, summary: x.title })),
      environmentalExceptions: environmental.map((x) => ({ recordId: x._id, reference: x.sampleNumber, status: x.assessment, summary: x.metricType }))
    }
  });
  await ShiftHandoverEvent.create({ organizationId: request.auth!.organizationId, handoverId: item._id, actorId: request.auth!.userId, eventType: "created" });
  await recordAudit({
    organizationId: request.auth!.organizationId,
    actorId: request.auth!.userId,
    action: "shift_handover.created",
    entityType: "ShiftHandover",
    entityId: item._id,
    metadata: { siteId: site._id.toString(), shiftCode: item.shiftCode, snapshotCounts: { hazards: hazards.length, correctiveActions: actions.length, equipment: equipment.length, maintenance: maintenance.length, environmental: environmental.length } }
  });
  response.status(201).json({ item });
}));

shiftHandoversRouter.patch("/:id/acknowledgement", allowRoles("owner", "admin", "supervisor"), asyncHandler(async (request, response) => {
  const id = String(request.params.id);
  if (!Types.ObjectId.isValid(id)) {
    response.status(400).json({ error: { code: "INVALID_ID", message: "Handover id is invalid" } });
    return;
  }
  const parsed = z.object({
    decision: z.enum(["acknowledge", "return_for_clarification"]),
    reason: z.string().trim().min(8).max(1500).optional()
  }).superRefine((value, context) => {
    if (value.decision === "return_for_clarification" && !value.reason) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["reason"], message: "A reason is required when returning a handover" });
    }
  }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const current = await ShiftHandover.findOne({ _id: id, organizationId: request.auth!.organizationId });
  if (!current) {
    response.status(404).json({ error: { code: "HANDOVER_NOT_FOUND", message: "Shift handover not found" } });
    return;
  }
  if (!canAcknowledgeHandover(current.incomingSupervisorId.toString(), request.auth!.userId)) {
    response.status(403).json({ error: { code: "INCOMING_SUPERVISOR_REQUIRED", message: "Only the designated incoming supervisor can acknowledge or return this handover" } });
    return;
  }
  if (current.status !== "pending_acknowledgement") {
    response.status(409).json({ error: { code: "INVALID_HANDOVER_STATE", message: "Only pending handovers can be acknowledged or returned" } });
    return;
  }
  const status = parsed.data.decision === "acknowledge" ? "acknowledged" : "returned_for_clarification";
  const item = await ShiftHandover.findOneAndUpdate(
    { _id: current._id, organizationId: request.auth!.organizationId, status: "pending_acknowledgement", __v: current.__v },
    { $set: { status, respondedBy: request.auth!.userId, respondedAt: new Date(), returnReason: parsed.data.decision === "return_for_clarification" ? parsed.data.reason : undefined }, $inc: { __v: 1 } },
    { new: true, runValidators: true }
  );
  if (!item) {
    response.status(409).json({ error: { code: "STALE_HANDOVER", message: "The handover changed concurrently; refresh before retrying" } });
    return;
  }
  const eventType = parsed.data.decision === "acknowledge" ? "acknowledged" : "returned_for_clarification";
  await ShiftHandoverEvent.create({ organizationId: request.auth!.organizationId, handoverId: item._id, actorId: request.auth!.userId, eventType, rationale: parsed.data.reason });
  await recordAudit({ organizationId: request.auth!.organizationId, actorId: request.auth!.userId, action: `shift_handover.${eventType}`, entityType: "ShiftHandover", entityId: item._id, metadata: { reason: parsed.data.reason } });
  response.json({ item });
}));
