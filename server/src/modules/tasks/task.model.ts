import mongoose, { Schema, type Document, type Types } from "mongoose";

export const TASK_STATUSES = [
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "COMPLETED",
] as const;

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export interface ITaskComment {
  _id?: Types.ObjectId;
  authorId: Types.ObjectId;
  body: string;
  mentionUserIds: Types.ObjectId[];
  createdAt: Date;
}

export interface ITaskHistoryEntry {
  actorId: Types.ObjectId;
  action: string;
  field?: string;
  oldValue?: string;
  newValue?: string;
  createdAt: Date;
}

export interface ITask extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  projectId: Types.ObjectId;
  title: string;
  description: string;
  status: (typeof TASK_STATUSES)[number];
  priority: (typeof TASK_PRIORITIES)[number];
  assigneeIds: Types.ObjectId[];
  createdById: Types.ObjectId;
  dueDate?: Date;
  labels: string[];
  attachments: Array<{ name: string; url: string; sizeBytes: number }>;
  comments: ITaskComment[];
  history: ITaskHistoryEntry[];
  aiGenerated: boolean;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

const taskSchema = new Schema<ITask>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    title: { type: String, required: true, trim: true, maxlength: 220 },
    description: { type: String, default: "", maxlength: 4000 },
    status: { type: String, enum: TASK_STATUSES, default: "TODO" },
    priority: { type: String, enum: TASK_PRIORITIES, default: "MEDIUM" },
    assigneeIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    createdById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    dueDate: { type: Date },
    labels: [{ type: String, trim: true }],
    attachments: [
      {
        name: String,
        url: String,
        sizeBytes: Number,
      },
    ],
    comments: [
      {
        authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        body: { type: String, required: true, maxlength: 2000 },
        mentionUserIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
        createdAt: { type: Date, default: () => new Date() },
      },
    ],
    history: [
      {
        actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        action: { type: String, required: true },
        field: String,
        oldValue: String,
        newValue: String,
        createdAt: { type: Date, default: () => new Date() },
      },
    ],
    aiGenerated: { type: Boolean, default: false },
    position: { type: Number, default: 0 },
  },
  { timestamps: true }
);

taskSchema.index({ organizationId: 1, projectId: 1, status: 1 });
taskSchema.index({ organizationId: 1, assigneeIds: 1, dueDate: 1 });
taskSchema.index({ organizationId: 1, title: "text", description: "text" });

export const Task = mongoose.model<ITask>("Task", taskSchema);
