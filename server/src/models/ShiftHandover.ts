import { Schema, model } from "mongoose";

const referenceSchema = new Schema({
  recordId: { type: Schema.Types.ObjectId, required: true },
  reference: { type: String, required: true, trim: true, maxlength: 180 },
  status: { type: String, required: true, trim: true, maxlength: 40 },
  summary: { type: String, required: true, trim: true, maxlength: 240 }
}, { _id: false, strict: "throw" });

const snapshotSchema = new Schema({
  openHazards: { type: [referenceSchema], default: [], immutable: true },
  correctiveActions: { type: [referenceSchema], default: [], immutable: true },
  equipmentDowntime: { type: [referenceSchema], default: [], immutable: true },
  activeMaintenance: { type: [referenceSchema], default: [], immutable: true },
  environmentalExceptions: { type: [referenceSchema], default: [], immutable: true }
}, { _id: false, strict: "throw" });

const schema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, immutable: true },
  siteId: { type: Schema.Types.ObjectId, ref: "MineSite", required: true, immutable: true },
  shiftCode: { type: String, required: true, trim: true, uppercase: true, immutable: true },
  shiftType: { type: String, enum: ["day", "night"], required: true, immutable: true },
  startedAt: { type: Date, required: true, immutable: true },
  endedAt: { type: Date, required: true, immutable: true },
  outgoingSupervisorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  incomingSupervisorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  snapshot: { type: snapshotSchema, required: true, immutable: true },
  handoverNotes: { type: String, trim: true, maxlength: 3000, default: "", immutable: true },
  evidenceReferences: { type: [{ label: { type: String, required: true, trim: true, maxlength: 120 }, referenceId: { type: String, required: true, trim: true, maxlength: 180, match: /^[A-Za-z0-9._:-]+$/ } }], default: [], immutable: true },
  status: { type: String, enum: ["pending_acknowledgement", "acknowledged", "returned_for_clarification"], default: "pending_acknowledgement", required: true },
  acknowledgedBy: { type: Schema.Types.ObjectId, ref: "User" },
  acknowledgedAt: Date,
  returnReason: { type: String, trim: true, maxlength: 1500 }
}, { timestamps: true, optimisticConcurrency: true });

schema.index({ organizationId: 1, siteId: 1, startedAt: -1 });
schema.index(
  { organizationId: 1, siteId: 1, shiftCode: 1 },
  { unique: true, partialFilterExpression: { status: "pending_acknowledgement" } }
);
export const ShiftHandover = model("ShiftHandover", schema);
