import mongoose, { Schema, type Document as MongooseDoc, type Types } from "mongoose";

export interface IUser extends MongooseDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash?: string;
  avatarUrl?: string;
  googleId?: string;
  isSuperAdmin: boolean;
  emailVerified: boolean;
  emailVerifyTokenHash?: string;
  emailVerifyExpiresAt?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  notificationPreferences: {
    inApp: boolean;
    email: boolean;
    taskAssigned: boolean;
    mentions: boolean;
    documentIndexed: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    avatarUrl: { type: String },
    googleId: { type: String, sparse: true },
    isSuperAdmin: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },
    emailVerifyTokenHash: { type: String },
    emailVerifyExpiresAt: { type: Date },
    passwordResetTokenHash: { type: String },
    passwordResetExpiresAt: { type: Date },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      taskAssigned: { type: Boolean, default: true },
      mentions: { type: Boolean, default: true },
      documentIndexed: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

userSchema.index({ name: "text", email: "text" });

export const User = mongoose.model<IUser>("User", userSchema);

export interface IRefreshToken extends MongooseDoc {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  familyId: string;
  tokenHash: string;
  userAgent: string;
  ipAddress: string;
  revokedAt?: Date;
  replacedByHash?: string;
  expiresAt: Date;
  createdAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    familyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    userAgent: { type: String, default: "unknown" },
    ipAddress: { type: String, default: "unknown" },
    revokedAt: { type: Date },
    replacedByHash: { type: String },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

refreshTokenSchema.index({ userId: 1, revokedAt: 1 });
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model<IRefreshToken>("RefreshToken", refreshTokenSchema);
