import { Schema, model } from "mongoose";

const evidenceReferenceSchema = new Schema({
  label: { type: String, required: true, trim: true, maxlength: 120 },
  reference: { type: String, required: true, trim: true, maxlength: 500 }
}, { _id: false });

const correctiveActionSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  actionNumber: { type: String, required: true, uppercase: true, trim: true },
  sourceType: { type: String, enum: ["hazard", "inspection"], required: true },
  sourceId: { type: Schema.Types.ObjectId, required: true },
  siteId: { type: Schema.Types.ObjectId, ref: "MineSite", required: true },
  equipmentId: { type: Schema.Types.ObjectId, ref: "Equipment" },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  priority: { type: String, enum: ["low", "medium", "high", "critical"], required: true },
  status: { type: String, enum: ["open", "in_progress", "pending_verification", "verified", "cancelled"], default: "open" },
  assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
  dueAt: { type: Date, required: true },
  completionNotes: { type: String, trim: true, maxlength: 3000 },
  verificationNotes: { type: String, trim: true, maxlength: 2000 },
  evidenceReferences: { type: [evidenceReferenceSchema], default: [] },
  completedAt: { type: Date },
  verifiedAt: { type: Date },
  verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

correctiveActionSchema.index({ organizationId: 1, actionNumber: 1 }, { unique: true });
correctiveActionSchema.index({ organizationId: 1, status: 1, priority: 1, dueAt: 1 });
correctiveActionSchema.index({ organizationId: 1, sourceType: 1, sourceId: 1 });
export const CorrectiveAction = model("CorrectiveAction", correctiveActionSchema);
