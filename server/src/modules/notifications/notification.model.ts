import mongoose, { Schema, type Document, type Types } from "mongoose";

export const NOTIFICATION_TYPES = [
  "INVITATION_RECEIVED",
  "INVITATION_ACCEPTED",
  "TASK_ASSIGNED",
  "TASK_STATUS_UPDATED",
  "TASK_DEADLINE_APPROACHING",
  "DISCUSSION_MESSAGE",
  "TASK_COMMENT",
  "USER_MENTIONED",
  "DOCUMENT_UPLOADED",
  "DOCUMENT_INDEXED",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface INotification extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 160 },
    body: { type: String, required: true, maxlength: 600 },
    link: { type: String },
    readAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, organizationId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });

export const Notification = mongoose.model<INotification>("Notification", notificationSchema);
