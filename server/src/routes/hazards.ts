import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { HazardReport } from "../models/HazardReport.js";
import { MineSite } from "../models/MineSite.js";
import { Equipment } from "../models/Equipment.js";
import { User } from "../models/User.js";
import { recordAudit } from "../services/audit.js";
import { canTransitionHazard, hazardResponseTargetHours, type HazardStatus } from "../services/hazardLifecycle.js";
import { classifyHazardSla, type HazardSeverity } from "../services/hazardSlaIntelligence.js";
import { authenticate, allowRoles } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createReference } from "../utils/identifiers.js";

export const hazardsRouter = Router();
hazardsRouter.use(authenticate);

const createSchema = z.object({
  siteId: z.string().refine(Types.ObjectId.isValid),
  equipmentId: z.string().refine(Types.ObjectId.isValid).optional(),
  category: z.enum(["ground_control", "mobile_equipment", "fall", "electrical", "ventilation", "explosive", "chemical", "environmental", "other"]),
  severity: z.enum(["low", "medium", "high", "critical"]),
  title: z.string().trim().min(4).max(180),
  description: z.string().trim().min(8).max(4000),
  immediateAction: z.string().trim().max(1500).optional()
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(["open", "triaged", "mitigating", "resolved", "closed"]).optional(),
  severity: z.enum(["low", "medium", "high", "critical"]).optional(),
  siteId: z.string().refine(Types.ObjectId.isValid).optional(),
  slaState: z.enum(["overdue"]).optional()
});

hazardsRouter.get("/", asyncHandler(async (request, response) => {
  const parsed = listQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const { page, pageSize, status, severity, siteId, slaState } = parsed.data;
  const filter: Record<string, unknown> = { organizationId: request.auth!.organizationId };
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (siteId) filter.siteId = siteId;
  if (slaState === "overdue") {
    filter.status = { $nin: ["resolved", "closed"] };
    filter.dueAt = { $lt: new Date() };
  }

  const [items, total] = await Promise.all([
    HazardReport.find(filter).sort({ dueAt: 1, createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize)
      .populate("siteId", "siteCode name").populate("equipmentId", "equipmentCode name")
      .populate("reportedBy", "name").populate("assignedTo", "name").lean(),
    HazardReport.countDocuments(filter)
  ]);
  const now = new Date();
  const enrichedItems = items.map((item) => ({
    ...item,
    sla: classifyHazardSla({
      dueAt: item.dueAt,
      status: item.status as HazardStatus,
      severity: item.severity as HazardSeverity as HazardSeverity
    }, now)
  }));
  response.json({ items: enrichedItems, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}));

hazardsRouter.post("/", asyncHandler(async (request, response) => {
  const parsed = createSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const site = await MineSite.findOne({ _id: parsed.data.siteId, organizationId: request.auth!.organizationId }).select("_id");
  if (!site) {
    response.status(400).json({ error: { code: "INVALID_SITE_SCOPE", message: "Site must belong to your organization" } });
    return;
  }
  if (parsed.data.equipmentId) {
    const equipment = await Equipment.findOne({ _id: parsed.data.equipmentId, siteId: site._id, organizationId: request.auth!.organizationId }).select("_id");
    if (!equipment) {
      response.status(400).json({ error: { code: "INVALID_EQUIPMENT_SCOPE", message: "Equipment must belong to selected site" } });
      return;
    }
  }
  const dueAt = new Date(Date.now() + hazardResponseTargetHours(parsed.data.severity) * 3600000);
  const item = await HazardReport.create({
    ...parsed.data,
    hazardNumber: createReference("HZD"),
    organizationId: request.auth!.organizationId,
    reportedBy: request.auth!.userId,
    dueAt
  });
  await recordAudit({
    organizationId: request.auth!.organizationId,
    actorId: request.auth!.userId,
    action: "hazard.reported",
    entityType: "HazardReport",
    entityId: item._id,
    metadata: { hazardNumber: item.hazardNumber, severity: item.severity }
  });
  response.status(201).json({ item, sla: classifyHazardSla({ dueAt: item.dueAt, status: item.status as HazardStatus, severity: item.severity }, new Date()) });
}));

hazardsRouter.patch("/:id/status", allowRoles("owner", "admin", "supervisor", "safety_officer"), asyncHandler(async (request, response) => {
  const id = String(request.params.id);
  if (!Types.ObjectId.isValid(id)) {
    response.status(400).json({ error: { code: "INVALID_ID", message: "Hazard id is invalid" } });
    return;
  }
  const parsed = z.object({ status: z.enum(["open", "triaged", "mitigating", "resolved", "closed"]) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const item = await HazardReport.findOne({ _id: id, organizationId: request.auth!.organizationId });
  if (!item) {
    response.status(404).json({ error: { code: "HAZARD_NOT_FOUND", message: "Hazard report not found" } });
    return;
  }
  if (!canTransitionHazard(item.status as HazardStatus, parsed.data.status)) {
    response.status(409).json({ error: { code: "INVALID_STATUS_TRANSITION", message: `Cannot move hazard from ${item.status} to ${parsed.data.status}` } });
    return;
  }
  item.status = parsed.data.status;
  if (parsed.data.status === "resolved") item.resolvedAt = new Date();
  if (parsed.data.status === "mitigating" || parsed.data.status === "triaged") item.resolvedAt = undefined;
  await item.save();
  await recordAudit({
    organizationId: request.auth!.organizationId,
    actorId: request.auth!.userId,
    action: "hazard.status_changed",
    entityType: "HazardReport",
    entityId: item._id,
    metadata: { status: item.status }
  });
  response.json({ item, sla: classifyHazardSla({ dueAt: item.dueAt, status: item.status as HazardStatus, severity: item.severity }, new Date()) });
}));

hazardsRouter.patch("/:id/assign", allowRoles("owner", "admin", "supervisor", "safety_officer"), asyncHandler(async (request, response) => {
  const id = String(request.params.id);
  if (!Types.ObjectId.isValid(id)) {
    response.status(400).json({ error: { code: "INVALID_ID", message: "Hazard id is invalid" } });
    return;
  }
  const parsed = z.object({ userId: z.string().refine(Types.ObjectId.isValid) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } });
    return;
  }
  const [item, user] = await Promise.all([
    HazardReport.findOne({ _id: id, organizationId: request.auth!.organizationId }),
    User.findOne({ _id: parsed.data.userId, organizationId: request.auth!.organizationId, active: true }).select("_id")
  ]);
  if (!item) {
    response.status(404).json({ error: { code: "HAZARD_NOT_FOUND", message: "Hazard report not found" } });
    return;
  }
  if (!user) {
    response.status(400).json({ error: { code: "INVALID_ASSIGNEE", message: "Assignee must be an active organization member" } });
    return;
  }
  item.assignedTo = user._id;
  await item.save();
  await recordAudit({
    organizationId: request.auth!.organizationId,
    actorId: request.auth!.userId,
    action: "hazard.assigned",
    entityType: "HazardReport",
    entityId: item._id,
    metadata: { assignedTo: user._id.toString() }
  });
  response.json({ item, sla: classifyHazardSla({ dueAt: item.dueAt, status: item.status as HazardStatus, severity: item.severity }, new Date()) });
}));
