import mongoose, { Schema, type Document as MongooseDoc, type Types } from "mongoose";

export interface IDiscussion extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  projectId?: Types.ObjectId;
  channel: string;
  title: string;
  createdById: Types.ObjectId;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const discussionSchema = new Schema<IDiscussion>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project" },
    channel: { type: String, default: "general", trim: true, maxlength: 80 },
    title: { type: String, default: "General Discussion", trim: true, maxlength: 160 },
    createdById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    lastMessageAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

discussionSchema.index({ organizationId: 1, projectId: 1, channel: 1 }, { unique: false });

export const Discussion = mongoose.model<IDiscussion>("Discussion", discussionSchema);
