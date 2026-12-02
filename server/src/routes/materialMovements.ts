import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { MaterialMovement } from "../models/MaterialMovement.js";
import { MineSite } from "../models/MineSite.js";
import { HaulageCycle } from "../models/HaulageCycle.js";
import { ProductionShift } from "../models/ProductionShift.js";
import { recordAudit } from "../services/audit.js";
import { reconcileStockpile } from "../services/materialReconciliation.js";
import { authenticate, allowRoles } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createReference } from "../utils/identifiers.js";

export const materialMovementsRouter = Router();
materialMovementsRouter.use(authenticate);
const createSchema = z.object({
  siteId: z.string().refine(Types.ObjectId.isValid),
  stockpileCode: z.string().trim().min(2).max(60),
  material: z.string().trim().min(2).max(120),
  movementType: z.enum(["inbound", "outbound", "adjustment"]),
  adjustmentDirection: z.enum(["increase", "decrease"]).optional(),
  tonnes: z.coerce.number().positive().max(100000000),
  occurredAt: z.coerce.date(),
  sourceType: z.enum(["haulage_cycle", "production_shift", "manual"]),
  sourceId: z.string().refine(Types.ObjectId.isValid).optional(),
  notes: z.string().trim().max(1500).optional()
}).superRefine((value, ctx) => {
  if (value.movementType === "adjustment" && !value.adjustmentDirection) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["adjustmentDirection"], message: "Choose increase or decrease for an adjustment" });
  if (value.movementType !== "adjustment" && value.adjustmentDirection) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["adjustmentDirection"], message: "Adjustment direction is only valid for adjustments" });
  if (value.sourceType === "manual" && value.sourceId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["sourceId"], message: "Manual movements cannot reference another record" });
  if (value.sourceType !== "manual" && !value.sourceId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["sourceId"], message: "A source record is required" });
});
materialMovementsRouter.get("/", asyncHandler(async (request, response) => {
  const page = Math.max(1, Number(request.query.page) || 1), pageSize = Math.min(100, Math.max(1, Number(request.query.pageSize) || 25));
  const filter: Record<string, unknown> = { organizationId: request.auth!.organizationId };
  if (typeof request.query.siteId === "string" && Types.ObjectId.isValid(request.query.siteId)) filter.siteId = request.query.siteId;
  if (typeof request.query.stockpileCode === "string") filter.stockpileCode = request.query.stockpileCode.toUpperCase();
  if (typeof request.query.material === "string") filter.material = request.query.material;
  const [items, total] = await Promise.all([
    MaterialMovement.find(filter).sort({ occurredAt: -1 }).skip((page - 1) * pageSize).limit(pageSize)
      .populate("siteId", "siteCode name").populate("createdBy", "name").lean(),
    MaterialMovement.countDocuments(filter)
  ]);
  response.json({ items, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}));
materialMovementsRouter.post("/", allowRoles("owner", "admin", "supervisor", "operator"), asyncHandler(async (request, response) => {
  const parsed = createSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } }); return; }
  const org = request.auth!.organizationId;
  const site = await MineSite.findOne({ _id: parsed.data.siteId, organizationId: org }).select("_id");
  if (!site) { response.status(400).json({ error: { code: "INVALID_SITE_SCOPE", message: "Site must belong to your organization" } }); return; }
  if (parsed.data.sourceType === "haulage_cycle") {
    const cycle = await HaulageCycle.findOne({ _id: parsed.data.sourceId, organizationId: org, siteId: site._id, status: "approved" }).select("_id material payloadTonnes");
    if (!cycle || parsed.data.movementType !== "inbound" || parsed.data.material.toLowerCase() !== cycle.material.toLowerCase() || Math.abs(parsed.data.tonnes - cycle.payloadTonnes) > 0.01) {
      response.status(400).json({ error: { code: "INVALID_HAULAGE_REFERENCE", message: "An inbound movement must match an approved in-tenant haulage cycle's material and payload" } }); return;
    }
  } else if (parsed.data.sourceType === "production_shift") {
    const shift = await ProductionShift.findOne({ _id: parsed.data.sourceId, organizationId: org, siteId: site._id, status: "approved" }).select("_id material tonnesProduced");
    if (!shift || parsed.data.movementType !== "inbound" || parsed.data.material.toLowerCase() !== shift.material.toLowerCase() || parsed.data.tonnes > shift.tonnesProduced) {
      response.status(400).json({ error: { code: "INVALID_SHIFT_REFERENCE", message: "An inbound movement must reference an approved shift and cannot exceed its reported material tonnes" } }); return;
    }
  }
  const item = await MaterialMovement.create({
    ...parsed.data, siteId: site._id, stockpileCode: parsed.data.stockpileCode.toUpperCase(),
    movementCode: createReference("MOV"), organizationId: org, createdBy: request.auth!.userId
  });
  await recordAudit({ organizationId: org, actorId: request.auth!.userId, action: "material_movement.recorded", entityType: "MaterialMovement", entityId: item._id, metadata: { movementCode: item.movementCode, stockpileCode: item.stockpileCode, movementType: item.movementType, tonnes: item.tonnes, sourceType: item.sourceType } });
  response.status(201).json({ item });
}));
materialMovementsRouter.get("/reconciliation", asyncHandler(async (request, response) => {
  const parsed = z.object({
    siteId: z.string().refine(Types.ObjectId.isValid),
    stockpileCode: z.string().trim().min(2).max(60),
    material: z.string().trim().min(2).max(120),
    from: z.coerce.date(),
    to: z.coerce.date(),
    openingTonnes: z.coerce.number().min(0).max(100000000).default(0)
  }).safeParse(request.query);
  if (!parsed.success || parsed.data.to <= parsed.data.from || parsed.data.to.getTime() - parsed.data.from.getTime() > 366 * 86400000) {
    response.status(400).json({ error: { code: "INVALID_RECONCILIATION_QUERY", message: "Provide site, stockpile, material and a positive date range no longer than 366 days" } }); return;
  }
  const site = await MineSite.findOne({ _id: parsed.data.siteId, organizationId: request.auth!.organizationId }).select("_id siteCode name");
  if (!site) { response.status(404).json({ error: { code: "SITE_NOT_FOUND", message: "Site not found" } }); return; }
  const movements = await MaterialMovement.find({
    organizationId: request.auth!.organizationId, siteId: site._id,
    stockpileCode: parsed.data.stockpileCode.toUpperCase(), material: parsed.data.material,
    occurredAt: { $gte: parsed.data.from, $lt: parsed.data.to }
  }).select("movementType adjustmentDirection tonnes").sort({ occurredAt: 1 }).limit(5001).lean();
  const result = reconcileStockpile({ openingTonnes: parsed.data.openingTonnes, movements: movements.slice(0, 5000) });
  response.json({
    site, stockpileCode: parsed.data.stockpileCode.toUpperCase(), material: parsed.data.material,
    period: { from: parsed.data.from.toISOString(), to: parsed.data.to.toISOString() },
    reconciliation: result, sourceCount: movements.length, truncated: movements.length > 5000,
    note: "Closing tonnes are calculated from the supplied opening balance and operator-entered ledger movements. This is not a surveyed stockpile measurement, grade/assay result or accounting valuation."
  });
}));
