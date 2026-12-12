import mongoose, { Schema, type Document as MongooseDoc, type Types } from "mongoose";

export interface ISubscription extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  plan: "FREE" | "PRO" | "BUSINESS";
  status: "ACTIVE" | "PAST_DUE" | "CANCELED" | "TRIALING";
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  aiRequestsThisMonth: number;
  storageUsedBytes: number;
  usageResetAt: Date;
  currentPeriodStart: Date;
  currentPeriodEnd?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, unique: true },
    plan: { type: String, enum: ["FREE", "PRO", "BUSINESS"], default: "FREE" },
    status: {
      type: String,
      enum: ["ACTIVE", "PAST_DUE", "CANCELED", "TRIALING"],
      default: "ACTIVE",
    },
    stripeCustomerId: { type: String },
    stripeSubscriptionId: { type: String },
    aiRequestsThisMonth: { type: Number, default: 0 },
    storageUsedBytes: { type: Number, default: 0 },
    usageResetAt: { type: Date, default: () => new Date() },
    currentPeriodStart: { type: Date, default: () => new Date() },
    currentPeriodEnd: { type: Date },
  },
  { timestamps: true }
);

export const Subscription = mongoose.model<ISubscription>("Subscription", subscriptionSchema);

export interface IPayment extends MongooseDoc {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  subscriptionId?: Types.ObjectId;
  plan: "FREE" | "PRO" | "BUSINESS";
  amountUsd: number;
  currency: string;
  status: "PAID" | "PENDING" | "FAILED" | "CANCELED";
  provider: "stripe" | "stripe-test-stub";
  providerSessionId?: string;
  description: string;
  createdAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: "Subscription" },
    plan: { type: String, enum: ["FREE", "PRO", "BUSINESS"], required: true },
    amountUsd: { type: Number, required: true },
    currency: { type: String, default: "usd" },
    status: { type: String, enum: ["PAID", "PENDING", "FAILED", "CANCELED"], default: "PAID" },
    provider: { type: String, enum: ["stripe", "stripe-test-stub"], default: "stripe" },
    providerSessionId: { type: String },
    description: { type: String, required: true },
  },
  { timestamps: true }
);

paymentSchema.index({ organizationId: 1, createdAt: -1 });

export const Payment = mongoose.model<IPayment>("Payment", paymentSchema);
