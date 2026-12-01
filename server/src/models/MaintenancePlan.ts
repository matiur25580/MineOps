import { Schema, model } from "mongoose";

const partSchema = new Schema({
  partNumber: { type: String, trim: true, maxlength: 80 },
  description: { type: String, required: true, trim: true, maxlength: 180 },
  quantity: { type: Number, required: true, min: 0.01, max: 100000 },
  unit: { type: String, required: true, trim: true, maxlength: 30 }
}, { _id: false });

const maintenanceHistorySchema = new Schema({
  performedAt: { type: Date, required: true },
  performedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  operatingHours: { type: Number, min: 0 },
  laborMinutes: { type: Number, min: 0, max: 100000 },
  completionNotes: { type: String, required: true, trim: true, maxlength: 3000 },
  partsUsed: { type: [partSchema], default: [] }
}, { _id: true });

const maintenancePlanSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  planCode: { type: String, required: true, uppercase: true, trim: true },
  equipmentId: { type: Schema.Types.ObjectId, ref: "Equipment", required: true },
  siteId: { type: Schema.Types.ObjectId, ref: "MineSite", required: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, trim: true, maxlength: 3000 },
  maintenanceType: { type: String, enum: ["preventive", "inspection", "calibration", "lubrication", "safety_check"], required: true },
  intervalDays: { type: Number, required: true, min: 1, max: 3650 },
  nextDueAt: { type: Date, required: true },
  status: { type: String, enum: ["active", "paused", "retired"], default: "active" },
  lastPerformedAt: { type: Date },
  history: { type: [maintenanceHistorySchema], default: [] },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

maintenancePlanSchema.index({ organizationId: 1, planCode: 1 }, { unique: true });
maintenancePlanSchema.index({ organizationId: 1, status: 1, nextDueAt: 1 });
maintenancePlanSchema.index({ organizationId: 1, equipmentId: 1, status: 1 });
export const MaintenancePlan = model("MaintenancePlan", maintenancePlanSchema);
