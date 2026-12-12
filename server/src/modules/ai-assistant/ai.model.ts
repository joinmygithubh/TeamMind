import mongoose, { Schema, type Document as MongooseDoc, type Types } from "mongoose";

export interface IAiCitation {
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  score: number;
  excerpt: string;
}

export interface IAiSuggestedTask {
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  suggestedDueDate?: string;
}

export interface IConversation extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  projectId?: Types.ObjectId;
  documentIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, default: "Workspace AI Assistant", maxlength: 160 },
    projectId: { type: Schema.Types.ObjectId, ref: "Project" },
    documentIds: [{ type: Schema.Types.ObjectId, ref: "Document" }],
  },
  { timestamps: true }
);

conversationSchema.index({ organizationId: 1, userId: 1, updatedAt: -1 });

export const Conversation = mongoose.model<IConversation>("Conversation", conversationSchema);
