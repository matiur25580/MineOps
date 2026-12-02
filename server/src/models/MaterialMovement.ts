import { Schema, model } from "mongoose";

const schema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  movementCode: { type: String, required: true, trim: true, uppercase: true },
  siteId: { type: Schema.Types.ObjectId, ref: "MineSite", required: true },
  stockpileCode: { type: String, required: true, trim: true, uppercase: true, maxlength: 60 },
  material: { type: String, required: true, trim: true, maxlength: 120 },
  movementType: { type: String, enum: ["inbound", "outbound", "adjustment"], required: true },
  adjustmentDirection: { type: String, enum: ["increase", "decrease"] },
  tonnes: { type: Number, required: true, min: 0.01, max: 100000000 },
  occurredAt: { type: Date, required: true },
  sourceType: { type: String, enum: ["haulage_cycle", "production_shift", "manual"], required: true },
  sourceId: { type: Schema.Types.ObjectId },
  notes: { type: String, trim: true, maxlength: 1500, default: "" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true, versionKey: false });
schema.index({ organizationId: 1, movementCode: 1 }, { unique: true });
schema.index({ organizationId: 1, siteId: 1, stockpileCode: 1, material: 1, occurredAt: 1 });
schema.index({ organizationId: 1, sourceType: 1, sourceId: 1 }, { unique: true, partialFilterExpression: { sourceId: { $exists: true } } });
schema.pre("findOneAndUpdate", function () { throw new Error("Material movements are append-only"); });
schema.pre("updateOne", function () { throw new Error("Material movements are append-only"); });
schema.pre("deleteOne", function () { throw new Error("Material movements are append-only"); });
export const MaterialMovement = model("MaterialMovement", schema);
