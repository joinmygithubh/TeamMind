import mongoose, { Schema, type Document as MongooseDoc, type Types } from "mongoose";

export const DOC_STATUSES = ["UPLOADED", "PROCESSING", "INDEXED", "FAILED"] as const;
export const DOC_ACCESS_LEVELS = ["ORG", "PROJECT", "RESTRICTED"] as const;

export interface IDocumentRecord extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  projectId?: Types.ObjectId;
  folder: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  storageProvider: "local" | "s3" | "cloudinary";
  extractedText: string;
  status: (typeof DOC_STATUSES)[number];
  processingError?: string;
  chunkCount: number;
  accessLevel: (typeof DOC_ACCESS_LEVELS)[number];
  allowedUserIds: Types.ObjectId[];
  uploadedById: Types.ObjectId;
  indexedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocumentRecord>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project" },
    folder: { type: String, default: "Root", trim: true, maxlength: 100 },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storageKey: { type: String, required: true },
    storageProvider: { type: String, enum: ["local", "s3", "cloudinary"], default: "local" },
    extractedText: { type: String, default: "" },
    status: { type: String, enum: DOC_STATUSES, default: "UPLOADED" },
    processingError: { type: String },
    chunkCount: { type: Number, default: 0 },
    accessLevel: { type: String, enum: DOC_ACCESS_LEVELS, default: "ORG" },
    allowedUserIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    uploadedById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    indexedAt: { type: Date },
  },
  { timestamps: true }
);

documentSchema.index({ organizationId: 1, folder: 1, createdAt: -1 });
documentSchema.index({ organizationId: 1, title: "text", extractedText: "text" });

export const DocumentModel = mongoose.model<IDocumentRecord>("Document", documentSchema);

export interface IDocumentChunk extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  documentId: Types.ObjectId;
  projectId?: Types.ObjectId;
  documentTitle: string;
  chunkIndex: number;
  content: string;
  tokenEstimate: number;
  embedding: number[];
  accessLevel: (typeof DOC_ACCESS_LEVELS)[number];
  allowedUserIds: Types.ObjectId[];
  createdAt: Date;
}

const documentChunkSchema = new Schema<IDocumentChunk>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    documentId: { type: Schema.Types.ObjectId, ref: "Document", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project" },
    documentTitle: { type: String, required: true },
    chunkIndex: { type: Number, required: true },
    content: { type: String, required: true },
    tokenEstimate: { type: Number, required: true },
    embedding: { type: [Number], required: true },
    accessLevel: { type: String, enum: DOC_ACCESS_LEVELS, default: "ORG" },
    allowedUserIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

documentChunkSchema.index({ organizationId: 1, documentId: 1, chunkIndex: 1 }, { unique: true });

export const DocumentChunk = mongoose.model<IDocumentChunk>("DocumentChunk", documentChunkSchema);
