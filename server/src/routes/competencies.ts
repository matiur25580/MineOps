import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { WorkerCompetency } from "../models/WorkerCompetency.js";
import { Worker } from "../models/Worker.js";
import { recordAudit } from "../services/audit.js";
import { evaluateWorkerReadiness } from "../services/competencyReadiness.js";
import { authenticate, allowRoles } from "../middleware/authenticate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
export const competenciesRouter = Router();
competenciesRouter.use(authenticate);
const createSchema = z.object({
  workerId: z.string().refine(Types.ObjectId.isValid), competencyCode: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2).max(160), category: z.enum(["equipment_operation", "high_risk_work", "safety", "emergency_response", "technical", "environmental", "other"]),
  level: z.number().int().min(1).max(5), assessmentScore: z.number().min(0).max(100), passingScore: z.number().min(0).max(100),
  assessedAt: z.coerce.date(), expiresAt: z.coerce.date(), evidenceReference: z.string().trim().max(300).optional(), assessorNotes: z.string().trim().max(2000).optional()
}).refine(value => value.expiresAt > value.assessedAt, { path: ["expiresAt"], message: "Expiry must follow assessment date" });
competenciesRouter.get("/readiness", asyncHandler(async (req, res) => {
  if (typeof req.query.siteId !== "string" || !Types.ObjectId.isValid(req.query.siteId) || typeof req.query.requiredCodes !== "string") { res.status(400).json({ error: { code: "INVALID_READINESS_QUERY", message: "siteId and comma-separated requiredCodes are required" } }); return; }
  const requiredCodes = [...new Set(req.query.requiredCodes.split(",").map(code => code.trim().toUpperCase()).filter(Boolean))];
  if (!requiredCodes.length || requiredCodes.length > 30) { res.status(400).json({ error: { code: "INVALID_REQUIRED_CODES", message: "Provide between 1 and 30 competency codes" } }); return; }
  const org = req.auth!.organizationId, siteId = req.query.siteId;
  const workers = await Worker.find({ organizationId: org, siteId, status: "active" }).select("_id employeeNumber name jobTitle").sort({ name: 1 }).lean();
  const evidence = await WorkerCompetency.find({ organizationId: org, workerId: { $in: workers.map(worker => worker._id) }, competencyCode: { $in: requiredCodes } }).sort({ assessedAt: -1 }).lean();
  const now = new Date();
  const results = workers.map(worker => {
    const latestByCode = new Map<string, typeof evidence[number]>();
    for (const item of evidence) if (!latestByCode.has(item.competencyCode)) latestByCode.set(item.competencyCode, item);
    const readiness = evaluateWorkerReadiness(requiredCodes, [...latestByCode.values()], now);
    return { worker, ...readiness };
  });
  res.json({ requiredCodes, eligibleCount: results.filter(item => item.eligible).length, ineligibleCount: results.filter(item => !item.eligible).length, evaluatedAt: now.toISOString(), items: results, note: "Readiness is a document-based screening result from the latest recorded assessment per competency; it does not replace statutory authorization, site induction or supervisor confirmation." });
}));
competenciesRouter.get("/", asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1), pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));
  const filter: Record<string, unknown> = { organizationId: req.auth!.organizationId };
  if (typeof req.query.workerId === "string" && Types.ObjectId.isValid(req.query.workerId)) filter.workerId = req.query.workerId;
  if (typeof req.query.status === "string") filter.status = req.query.status;
  if (typeof req.query.competencyCode === "string") filter.competencyCode = req.query.competencyCode.toUpperCase();
  const [items, total] = await Promise.all([WorkerCompetency.find(filter).sort({ assessedAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).populate("workerId", "employeeNumber name jobTitle siteId").populate("assessedBy", "name").populate("statusChangedBy", "name").lean(), WorkerCompetency.countDocuments(filter)]);
  res.json({ items, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}));
competenciesRouter.post("/", allowRoles("owner", "admin", "supervisor", "safety_officer"), asyncHandler(async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } }); return; }
  const org = req.auth!.organizationId;
  const worker = await Worker.findOne({ _id: parsed.data.workerId, organizationId: org, status: "active" }).select("_id employeeNumber");
  if (!worker) { res.status(400).json({ error: { code: "INVALID_WORKER_SCOPE", message: "Worker must be active and belong to your organization" } }); return; }
  const item = await WorkerCompetency.create({ ...parsed.data, competencyCode: parsed.data.competencyCode.toUpperCase(), organizationId: org, assessedBy: req.auth!.userId });
  await recordAudit({ organizationId: org, actorId: req.auth!.userId, action: "worker_competency.recorded", entityType: "WorkerCompetency", entityId: item._id, metadata: { workerId: worker._id, competencyCode: item.competencyCode, assessmentScore: item.assessmentScore, expiresAt: item.expiresAt } });
  res.status(201).json({ item });
}));
competenciesRouter.patch("/:id/status", allowRoles("owner", "admin", "supervisor", "safety_officer"), asyncHandler(async (req, res) => {
  if (!Types.ObjectId.isValid(String(req.params.id))) { res.status(400).json({ error: { code: "INVALID_ID", message: "Competency id is invalid" } }); return; }
  const parsed = z.object({ status: z.enum(["suspended", "revoked"]), reason: z.string().trim().min(8).max(1000) }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() } }); return; }
  const item = await WorkerCompetency.findOne({ _id: req.params.id, organizationId: req.auth!.organizationId });
  if (!item) { res.status(404).json({ error: { code: "COMPETENCY_NOT_FOUND", message: "Competency record not found" } }); return; }
  if (item.status !== "active") { res.status(409).json({ error: { code: "INVALID_STATUS_TRANSITION", message: "Only active competency records can be suspended or revoked" } }); return; }
  item.status = parsed.data.status; item.statusChangedBy = new Types.ObjectId(req.auth!.userId); item.statusChangedAt = new Date(); item.assessorNotes = [item.assessorNotes, `${parsed.data.status}: ${parsed.data.reason}`].filter(Boolean).join("\n");
  await item.save();
  await recordAudit({ organizationId: req.auth!.organizationId, actorId: req.auth!.userId, action: "worker_competency.status_changed", entityType: "WorkerCompetency", entityId: item._id, metadata: { status: item.status, reason: parsed.data.reason } });
  res.json({ item });
}));
