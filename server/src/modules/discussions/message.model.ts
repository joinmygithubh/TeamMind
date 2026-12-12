import mongoose, { Schema, type Document as MongooseDoc, type Types } from "mongoose";

export interface IMessage extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  discussionId?: Types.ObjectId;
  conversationId?: Types.ObjectId;
  projectId?: Types.ObjectId;
  channel?: string;
  senderType: "USER" | "ASSISTANT";
  authorId?: Types.ObjectId;
  content: string;
  mentionUserIds: Types.ObjectId[];
  citations?: Array<{
    documentId: string;
    documentTitle: string;
    chunkIndex: number;
    score: number;
    excerpt: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    discussionId: { type: Schema.Types.ObjectId, ref: "Discussion" },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation" },
    projectId: { type: Schema.Types.ObjectId, ref: "Project" },
    channel: { type: String, trim: true, maxlength: 80 },
    senderType: { type: String, enum: ["USER", "ASSISTANT"], default: "USER" },
    authorId: { type: Schema.Types.ObjectId, ref: "User" },
    content: { type: String, required: true, maxlength: 20_000 },
    mentionUserIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    citations: [
      {
        documentId: String,
        documentTitle: String,
        chunkIndex: Number,
        score: Number,
        excerpt: String,
      },
    ],
  },
  { timestamps: true }
);

messageSchema.index({ organizationId: 1, discussionId: 1, createdAt: 1 });
messageSchema.index({ organizationId: 1, conversationId: 1, createdAt: 1 });
messageSchema.index({ organizationId: 1, channel: 1, createdAt: 1 });
messageSchema.index({ organizationId: 1, content: "text" });

export const Message = mongoose.model<IMessage>("Message", messageSchema);
