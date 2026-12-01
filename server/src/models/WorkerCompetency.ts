import { Schema, model } from "mongoose";
const schema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  workerId: { type: Schema.Types.ObjectId, ref: "Worker", required: true },
  competencyCode: { type: String, required: true, trim: true, uppercase: true, maxlength: 60 },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  category: { type: String, enum: ["equipment_operation", "high_risk_work", "safety", "emergency_response", "technical", "environmental", "other"], required: true },
  level: { type: Number, required: true, min: 1, max: 5 },
  assessmentScore: { type: Number, required: true, min: 0, max: 100 },
  passingScore: { type: Number, required: true, min: 0, max: 100 },
  assessedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  status: { type: String, enum: ["active", "suspended", "revoked"], default: "active" },
  evidenceReference: { type: String, trim: true, maxlength: 300 },
  assessorNotes: { type: String, trim: true, maxlength: 2000 },
  assessedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  statusChangedBy: { type: Schema.Types.ObjectId, ref: "User" },
  statusChangedAt: Date
}, { timestamps: true });
schema.index({ organizationId: 1, workerId: 1, competencyCode: 1, assessedAt: -1 });
schema.index({ organizationId: 1, status: 1, expiresAt: 1 });
export const WorkerCompetency = model("WorkerCompetency", schema);
