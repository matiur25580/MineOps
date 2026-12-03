import { Schema, model } from "mongoose";

const schema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, immutable: true },
  handoverId: { type: Schema.Types.ObjectId, ref: "ShiftHandover", required: true, immutable: true },
  actorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  eventType: { type: String, enum: ["created", "acknowledged", "returned_for_clarification"], required: true, immutable: true },
  rationale: { type: String, trim: true, maxlength: 1500, immutable: true },
  occurredAt: { type: Date, required: true, default: Date.now, immutable: true }
}, { versionKey: false, strict: "throw" });

schema.index({ organizationId: 1, handoverId: 1, occurredAt: 1 });
export const ShiftHandoverEvent = model("ShiftHandoverEvent", schema);
