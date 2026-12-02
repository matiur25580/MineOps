import { Schema, model } from "mongoose";

const schema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  cycleCode: { type: String, required: true, trim: true, uppercase: true },
  siteId: { type: Schema.Types.ObjectId, ref: "MineSite", required: true },
  shiftId: { type: Schema.Types.ObjectId, ref: "ProductionShift", required: true },
  equipmentId: { type: Schema.Types.ObjectId, ref: "Equipment", required: true },
  operatorId: { type: Schema.Types.ObjectId, ref: "Worker", required: true },
  material: { type: String, required: true, trim: true, maxlength: 120 },
  sourceLocation: { type: String, required: true, trim: true, maxlength: 120 },
  destinationLocation: { type: String, required: true, trim: true, maxlength: 120 },
  payloadTonnes: { type: Number, required: true, min: 0.1, max: 100000 },
  loadedAt: { type: Date, required: true },
  arrivedAt: { type: Date, required: true },
  dumpedAt: { type: Date, required: true },
  queueMinutes: { type: Number, required: true, min: 0, max: 1440, default: 0 },
  notes: { type: String, trim: true, maxlength: 2000, default: "" },
  status: { type: String, enum: ["submitted", "approved", "rejected"], default: "submitted" },
  rejectionReason: { type: String, trim: true, maxlength: 1000 },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
  reviewedAt: Date
}, { timestamps: true });
schema.index({ organizationId: 1, cycleCode: 1 }, { unique: true });
schema.index({ organizationId: 1, siteId: 1, loadedAt: -1, status: 1 });
schema.index({ organizationId: 1, equipmentId: 1, loadedAt: -1 });
export const HaulageCycle = model("HaulageCycle", schema);
