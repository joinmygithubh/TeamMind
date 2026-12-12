import mongoose, { Schema, type Document as MongooseDoc, type Types } from "mongoose";
import { ORG_ROLES, type OrgRole } from "./organization.types.js";

export interface IOrganization extends MongooseDoc {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  ownerId: Types.ObjectId;
  plan: "FREE" | "PRO" | "BUSINESS";
  settings: {
    allowMemberInvites: boolean;
    defaultProjectVisibility: "ORG" | "PRIVATE";
  };
  createdAt: Date;
  updatedAt: Date;
}

const organizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: "", maxlength: 500 },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    plan: { type: String, enum: ["FREE", "PRO", "BUSINESS"], default: "FREE" },
    settings: {
      allowMemberInvites: { type: Boolean, default: false },
      defaultProjectVisibility: { type: String, enum: ["ORG", "PRIVATE"], default: "ORG" },
    },
  },
  { timestamps: true }
);

organizationSchema.index({ name: "text", slug: 1 });

export const Organization = mongoose.model<IOrganization>("Organization", organizationSchema);

export interface IOrganizationMember extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  role: OrgRole;
  createdAt: Date;
  updatedAt: Date;
}

const organizationMemberSchema = new Schema<IOrganizationMember>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ORG_ROLES, default: "TEAM_MEMBER" },
  },
  { timestamps: true }
);

organizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
organizationMemberSchema.index({ userId: 1 });

export const OrganizationMember = mongoose.model<IOrganizationMember>(
  "OrganizationMember",
  organizationMemberSchema
);

export interface IInvitation extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  email: string;
  role: OrgRole;
  tokenHash: string;
  invitedById: Types.ObjectId;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
  expiresAt: Date;
  createdAt: Date;
}

const invitationSchema = new Schema<IInvitation>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ORG_ROLES, default: "TEAM_MEMBER" },
    tokenHash: { type: String, required: true, unique: true },
    invitedById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "REJECTED", "EXPIRED"],
      default: "PENDING",
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

invitationSchema.index({ organizationId: 1, email: 1, status: 1 });

export const Invitation = mongoose.model<IInvitation>("Invitation", invitationSchema);

export interface IActivityLog extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  actorId?: Types.ObjectId;
  action: string;
  targetType: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

activityLogSchema.index({ organizationId: 1, createdAt: -1 });

export const ActivityLog = mongoose.model<IActivityLog>("ActivityLog", activityLogSchema);
