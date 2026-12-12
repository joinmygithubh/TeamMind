import mongoose, { Schema, type Document as MongooseDoc, type Types } from "mongoose";

export interface IComment extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  targetType: "TASK" | "DOCUMENT" | "DISCUSSION";
  targetId: Types.ObjectId;
  authorId: Types.ObjectId;
  body: string;
  mentionUserIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<IComment>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    targetType: { type: String, enum: ["TASK", "DOCUMENT", "DISCUSSION"], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, maxlength: 2000 },
    mentionUserIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

commentSchema.index({ organizationId: 1, targetType: 1, targetId: 1, createdAt: 1 });

export const Comment = mongoose.model<IComment>("Comment", commentSchema);
