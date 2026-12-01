import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { CorrectiveAction } from "../models/CorrectiveAction.js";
import { HazardReport } from "../models/HazardReport.js";
import { SafetyInspection } from "../models/SafetyInspection.js";
import { User } from "../models/User.js";
import { recordAudit } from "../services/audit.js";
import { canTransitionCorrectiveAction, type CorrectiveActionStatus } from "../services/correctiveActionLifecycle.js";
import { authenticate, allowRoles } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createReference } from "../utils/identifiers.js";

export const correctiveActionsRouter = Router();
correctiveActionsRouter.use(authenticate);

const evidenceSchema = z.object({
  label: z.string().trim().min(2).max(120),
  reference: z.string().trim().min(1).max(500)
});
const createSchema = z.object({
  sourceType: z.enum(["hazard", "inspection"]),
  sourceId: z.string().refine(Types.ObjectId.isValid),
  title: z.string().trim().min(4).max(180),
  description: z.string().trim().min(8).max(3000),
  priority: z.enum(["low", "medium", "high", "critical"]),
  assignedTo: z.string().refine(Types.ObjectId.isValid).optional(),
  dueAt: z.coerce.date(),
  evidenceReferences: z.array(evidenceSchema).max(10).default([])
});

correctiveActionsRouter.get("/", asyncHandler(async (request, response) => {
  const page = Math.max(1, Number(request.query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(request.query.pageSize) || 25));
  const filter: Record<string, unknown> = { organizationId: request.auth!.organizationId };
  if (typeof request.query.status === "string") filter.status = request.query.status;
  if (typeof request.query.priority === "string") filter.priority = request.query.priority;
  if (typeof request.query.sourceType === "string") filter.sourceType = request.query.sourceType;
  if (typeof request.query.siteId === "string" && Types.ObjectId.isValid(request.query.siteId)) filter.siteId = request.query.siteId;
  const [items, total] = await Promise.all([
    CorrectiveAction.find(filter).sort({ dueAt: 1, createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize)
      .populate("siteId", "siteCode name").populate("equipmentId", "equipmentCode name")
      .populate("assignedTo", "name email").populate("verifiedBy", "name").lean(),
    CorrectiveAction.countDocuments(filter)
  ]);
  response.json({ items, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}));

correctiveActionsRouter.post("/", allowRoles("owner", "admin", "supervisor", "safety_officer"), asyncHandler(async (request, response) => {
  const parsed = createSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  if (parsed.data.dueAt <= new Date()) {
    response.status(400).json({ error: { code: "INVALID_DUE_DATE", message: "Corrective action due date must be in the future" } });
    return;
  }

  const source = parsed.data.sourceType === "hazard"
    ? await HazardReport.findOne({ _id: parsed.data.sourceId, organizationId: request.auth!.organizationId }).select("siteId equipmentId status")
    : await SafetyInspection.findOne({ _id: parsed.data.sourceId, organizationId: request.auth!.organizationId, status: "completed" }).select("siteId equipmentId checklist correctiveActions");

  if (!source) {
    response.status(400).json({ error: { code: "INVALID_SOURCE_SCOPE", message: "Source record must exist in your organization; inspections must be completed" } });
    return;
  }
  if (parsed.data.sourceType === "hazard" && (source as { status: string }).status === "closed") {
    response.status(409).json({ error: { code: "SOURCE_CLOSED", message: "A corrective action cannot be opened from a closed hazard" } });
    return;
  }
  if (parsed.data.sourceType === "inspection") {
    const inspection = source as unknown as { checklist: Array<{ result: string }>; correctiveActions?: string };
    if (!inspection.checklist.some((check) => check.result === "fail") && !inspection.correctiveActions) {
      response.status(400).json({ error: { code: "NO_ACTIONABLE_FINDING", message: "The completed inspection has no failed check or corrective-action note" } });
      return;
    }
  }

  const assignee = parsed.data.assignedTo
    ? await User.findOne({ _id: parsed.data.assignedTo, organizationId: request.auth!.organizationId, active: true }).select("_id")
    : null;
  if (parsed.data.assignedTo && !assignee) {
    response.status(400).json({ error: { code: "INVALID_ASSIGNEE", message: "Assignee must be an active member of your organization" } });
    return;
  }

  const item = await CorrectiveAction.create({
    ...parsed.data,
    actionNumber: createReference("ACT"),
    organizationId: request.auth!.organizationId,
    siteId: source.siteId,
    equipmentId: source.equipmentId,
    createdBy: request.auth!.userId,
    updatedBy: request.auth!.userId
  });
  await recordAudit({
    organizationId: request.auth!.organizationId,
    actorId: request.auth!.userId,
    action: "corrective_action.created",
    entityType: "CorrectiveAction",
    entityId: item._id,
    metadata: { actionNumber: item.actionNumber, sourceType: item.sourceType, sourceId: item.sourceId.toString() }
  });
  response.status(201).json({ item });
}));

correctiveActionsRouter.patch("/:id/assign", allowRoles("owner", "admin", "supervisor", "safety_officer"), asyncHandler(async (request, response) => {
  const id = String(request.params.id);
  if (!Types.ObjectId.isValid(id)) {
    response.status(400).json({ error: { code: "INVALID_ID", message: "Corrective action id is invalid" } });
    return;
  }
  const parsed = z.object({ userId: z.string().refine(Types.ObjectId.isValid) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const [item, assignee] = await Promise.all([
    CorrectiveAction.findOne({ _id: id, organizationId: request.auth!.organizationId }),
    User.findOne({ _id: parsed.data.userId, organizationId: request.auth!.organizationId, active: true }).select("_id")
  ]);
  if (!item) {
    response.status(404).json({ error: { code: "ACTION_NOT_FOUND", message: "Corrective action not found" } });
    return;
  }
  if (!assignee) {
    response.status(400).json({ error: { code: "INVALID_ASSIGNEE", message: "Assignee must be an active organization member" } });
    return;
  }
  if (item.status === "verified" || item.status === "cancelled") {
    response.status(409).json({ error: { code: "ACTION_TERMINAL", message: "Terminal corrective actions cannot be reassigned" } });
    return;
  }
  item.assignedTo = assignee._id;
  item.updatedBy = new Types.ObjectId(request.auth!.userId);
  await item.save();
  await recordAudit({ organizationId: request.auth!.organizationId, actorId: request.auth!.userId, action: "corrective_action.assigned", entityType: "CorrectiveAction", entityId: item._id, metadata: { assignedTo: assignee._id.toString() } });
  response.json({ item });
}));

correctiveActionsRouter.patch("/:id/status", allowRoles("owner", "admin", "supervisor", "safety_officer"), asyncHandler(async (request, response) => {
  const id = String(request.params.id);
  if (!Types.ObjectId.isValid(id)) {
    response.status(400).json({ error: { code: "INVALID_ID", message: "Corrective action id is invalid" } });
    return;
  }
  const parsed = z.object({
    status: z.enum(["open", "in_progress", "pending_verification", "verified", "cancelled"]),
    completionNotes: z.string().trim().min(8).max(3000).optional(),
    verificationNotes: z.string().trim().min(8).max(2000).optional()
  }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const item = await CorrectiveAction.findOne({ _id: id, organizationId: request.auth!.organizationId });
  if (!item) {
    response.status(404).json({ error: { code: "ACTION_NOT_FOUND", message: "Corrective action not found" } });
    return;
  }
  if (!canTransitionCorrectiveAction(item.status as CorrectiveActionStatus, parsed.data.status)) {
    response.status(409).json({ error: { code: "INVALID_ACTION_TRANSITION", message: `Cannot move action from ${item.status} to ${parsed.data.status}` } });
    return;
  }
  if (parsed.data.status === "pending_verification" && !parsed.data.completionNotes) {
    response.status(400).json({ error: { code: "COMPLETION_NOTES_REQUIRED", message: "Completion notes are required before requesting verification" } });
    return;
  }
  if (parsed.data.status === "verified" && !parsed.data.verificationNotes) {
    response.status(400).json({ error: { code: "VERIFICATION_NOTES_REQUIRED", message: "Verification notes are required to close the action" } });
    return;
  }
  item.status = parsed.data.status;
  item.updatedBy = new Types.ObjectId(request.auth!.userId);
  if (parsed.data.completionNotes) item.completionNotes = parsed.data.completionNotes;
  if (parsed.data.verificationNotes) item.verificationNotes = parsed.data.verificationNotes;
  if (parsed.data.status === "pending_verification") item.completedAt = new Date();
  if (parsed.data.status === "in_progress") item.completedAt = undefined;
  if (parsed.data.status === "verified") {
    item.verifiedAt = new Date();
    item.verifiedBy = new Types.ObjectId(request.auth!.userId);
  }
  await item.save();
  await recordAudit({
    organizationId: request.auth!.organizationId,
    actorId: request.auth!.userId,
    action: "corrective_action.status_changed",
    entityType: "CorrectiveAction",
    entityId: item._id,
    metadata: { status: item.status }
  });
  response.json({ item });
}));
