import mongoose, { Schema, type Document as MongooseDoc, type Types } from "mongoose";

export interface IAiUsage extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  endpoint: string;
  modelName: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  createdAt: Date;
}

const aiUsageSchema = new Schema<IAiUsage>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    endpoint: { type: String, required: true, maxlength: 100 },
    modelName: { type: String, required: true, maxlength: 100 },
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
  },
  { timestamps: true }
);

aiUsageSchema.index({ organizationId: 1, createdAt: -1 });
aiUsageSchema.index({ organizationId: 1, userId: 1, createdAt: -1 });

export const AiUsage = mongoose.model<IAiUsage>("AiUsage", aiUsageSchema);
