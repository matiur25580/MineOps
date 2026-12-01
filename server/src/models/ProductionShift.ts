import { Schema, model } from "mongoose";
const equipmentHoursSchema = new Schema({
  equipmentId: { type: Schema.Types.ObjectId, ref: "Equipment", required: true },
  operatingHours: { type: Number, required: true, min: 0, max: 24 },
  idleHours: { type: Number, required: true, min: 0, max: 24 },
  downtimeHours: { type: Number, required: true, min: 0, max: 24 }
}, { _id: false });
const schema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  shiftCode: { type: String, required: true, trim: true, uppercase: true },
  siteId: { type: Schema.Types.ObjectId, ref: "MineSite", required: true },
  shiftType: { type: String, enum: ["day", "night"], required: true },
  startedAt: { type: Date, required: true },
  endedAt: { type: Date, required: true },
  material: { type: String, required: true, trim: true, maxlength: 120 },
  tonnesProduced: { type: Number, required: true, min: 0, max: 100000000 },
  workerIds: [{ type: Schema.Types.ObjectId, ref: "Worker", required: true }],
  equipmentHours: { type: [equipmentHoursSchema], default: [] },
  notes: { type: String, trim: true, maxlength: 3000, default: "" },
  status: { type: String, enum: ["draft", "submitted", "approved", "rejected"], default: "draft" },
  rejectionReason: { type: String, trim: true, maxlength: 1000 },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
  reviewedAt: Date
}, { timestamps: true });
schema.index({ organizationId: 1, shiftCode: 1 }, { unique: true });
schema.index({ organizationId: 1, siteId: 1, startedAt: -1, status: 1 });
schema.index({ organizationId: 1, workerIds: 1, startedAt: -1 });
export const ProductionShift = model("ProductionShift", schema);
