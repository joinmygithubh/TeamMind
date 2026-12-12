import mongoose, { Schema, type Document, type Types } from "mongoose";

export const PROJECT_STATUSES = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"] as const;
export const PROJECT_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export interface IProject extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  description: string;
  status: (typeof PROJECT_STATUSES)[number];
  priority: (typeof PROJECT_PRIORITIES)[number];
  managerId?: Types.ObjectId;
  memberIds: Types.ObjectId[];
  deadline?: Date;
  progress: number;
  createdById: Types.ObjectId;
  archivedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: "", maxlength: 2000 },
    status: { type: String, enum: PROJECT_STATUSES, default: "ACTIVE" },
    priority: { type: String, enum: PROJECT_PRIORITIES, default: "MEDIUM" },
    managerId: { type: Schema.Types.ObjectId, ref: "User" },
    memberIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    deadline: { type: Date },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    createdById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    archivedAt: { type: Date },
  },
  { timestamps: true }
);

projectSchema.index({ organizationId: 1, status: 1 });
projectSchema.index({ organizationId: 1, name: "text", description: "text" });

export const Project = mongoose.model<IProject>("Project", projectSchema);
