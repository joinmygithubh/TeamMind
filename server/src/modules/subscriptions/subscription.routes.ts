import express, { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { paymentProvider } from "../../integrations/payments/paymentProvider.js";
import { authenticate } from "../../middleware/auth.js";
import { requireOrgMember, requirePermission } from "../../middleware/rbac.js";
import { validateRequest } from "../../middleware/validate.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { NotFoundError } from "../../utils/errors.js";
import { DocumentModel } from "../documents/document.model.js";
import { ActivityLog, Organization } from "../organizations/organization.model.js";
import { Project } from "../projects/project.model.js";
import { PLAN_LIMITS } from "./subscription.constants.js";
import { Payment, Subscription } from "./subscription.model.js";

const router = Router();

const checkoutSchema = z.object({
  plan: z.enum(["PRO", "BUSINESS"]),
});

const changePlanSchema = z.object({
  plan: z.enum(["FREE", "PRO", "BUSINESS"]),
});

export const stripeWebhookRouter = Router();
stripeWebhookRouter.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const signature = req.headers["stripe-signature"] as string | undefined;
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(JSON.stringify(req.body ?? {}));

      const event = paymentProvider.verifyWebhook(rawBody, signature);
      const obj = event.data.object;
      const metadata = (obj.metadata as Record<string, string> | undefined) ?? {};
      const organizationId = metadata.organizationId;
      const plan = metadata.plan as "PRO" | "BUSINESS" | undefined;

      if (event.type === "checkout.session.completed" && organizationId && plan) {
        await Organization.updateOne({ _id: organizationId }, { $set: { plan } });
        const sub = await Subscription.findOneAndUpdate(
          { organizationId },
          {
            $set: {
              plan,
              status: "ACTIVE",
              stripeCustomerId: obj.customer as string | undefined,
              stripeSubscriptionId: obj.subscription as string | undefined,
            },
          },
          { upsert: true, new: true }
        );

        await Payment.create({
          organizationId,
          subscriptionId: sub._id,
          plan,
          amountUsd: PLAN_LIMITS[plan].priceMonthlyUsd ?? 0,
          status: "PAID",
          provider: "stripe",
          providerSessionId: obj.id as string | undefined,
          description: `Subscribed to ${PLAN_LIMITS[plan].name} plan via Stripe`,
        });
      } else if (event.type === "customer.subscription.deleted" && organizationId) {
        await Organization.updateOne({ _id: organizationId }, { $set: { plan: "FREE" } });
        await Subscription.updateOne(
          { organizationId },
          { $set: { plan: "FREE", status: "CANCELED" } }
        );
      }

      res.json({ received: true });
    } catch (err) {
      next(err);
    }
  }
);

// Public configurable pricing endpoint for marketing site & /pricing
router.get("/plans", (_req: Request, res: Response) => {
  sendSuccess(res, {
    plans: Object.values(PLAN_LIMITS),
    pricingConfigured: Boolean(process.env.PLAN_PRICE_PRO || process.env.PLAN_PRICE_BUSINESS),
  });
});

router.use(authenticate, requireOrgMember);

router.get("/overview", requirePermission("org:read"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const org = await Organization.findById(req.organizationId!).lean();
    if (!org) throw new NotFoundError("Organization not found");

    const sub =
      (await Subscription.findOne({ organizationId: org._id }).lean()) ??
      (await Subscription.create({ organizationId: org._id, plan: org.plan, status: "ACTIVE" })).toObject();

    const [projectCount, documentCount, history] = await Promise.all([
      Project.countDocuments({ organizationId: org._id, status: { $ne: "ARCHIVED" } }),
      DocumentModel.countDocuments({ organizationId: org._id }),
      Payment.find({ organizationId: org._id }).sort({ createdAt: -1 }).limit(20).lean(),
    ]);

    sendSuccess(res, {
      currentPlan: sub.plan,
      subscriptionStatus: sub.status,
      limits: PLAN_LIMITS[sub.plan],
      allPlans: PLAN_LIMITS,
      usage: {
        projects: projectCount,
        documents: documentCount,
        storageUsedBytes: sub.storageUsedBytes,
        aiRequestsThisMonth: sub.aiRequestsThisMonth,
      },
      history,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  "/checkout",
  requirePermission("org:billing"),
  validateRequest({ body: checkoutSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const org = await Organization.findById(req.organizationId!);
      if (!org) throw new NotFoundError("Organization not found");

      const session = await paymentProvider.createCheckoutSession({
        organizationId: org._id.toString(),
        organizationName: org.name,
        customerEmail: req.user!.email,
        plan: req.body.plan,
        successUrl: `${env.CLIENT_URL}/billing`,
        cancelUrl: `${env.CLIENT_URL}/billing`,
      });

      if (session.provider === "stripe-test-stub") {
        org.plan = req.body.plan;
        await org.save();

        const sub = await Subscription.findOneAndUpdate(
          { organizationId: org._id },
          { $set: { plan: req.body.plan, status: "ACTIVE" } },
          { upsert: true, new: true }
        );

        await Payment.create({
          organizationId: org._id,
          subscriptionId: sub._id,
          plan: req.body.plan,
          amountUsd: PLAN_LIMITS[req.body.plan as "PRO" | "BUSINESS"].priceMonthlyUsd ?? 0,
          status: "PAID",
          provider: "stripe-test-stub",
          providerSessionId: session.sessionId,
          description: `Upgraded to ${req.body.plan} (Stripe Test Mode)`,
        });
      }

      sendSuccess(res, session);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/change-plan",
  requirePermission("org:billing"),
  validateRequest({ body: changePlanSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const org = await Organization.findById(req.organizationId!);
      if (!org) throw new NotFoundError("Organization not found");

      org.plan = req.body.plan;
      await org.save();

      const sub = await Subscription.findOneAndUpdate(
        { organizationId: org._id },
        { $set: { plan: req.body.plan, status: "ACTIVE" } },
        { upsert: true, new: true }
      );

      await Payment.create({
        organizationId: org._id,
        subscriptionId: sub._id,
        plan: req.body.plan,
        amountUsd: PLAN_LIMITS[req.body.plan as "FREE" | "PRO" | "BUSINESS"].priceMonthlyUsd ?? 0,
        status: "PAID",
        provider: "stripe-test-stub",
        description: `Switched subscription plan to ${req.body.plan}`,
      });

      await ActivityLog.create({
        organizationId: org._id,
        actorId: req.user!.id,
        action: "SUBSCRIPTION_PLAN_CHANGED",
        targetType: "Subscription",
        targetId: sub._id.toString(),
        metadata: { plan: req.body.plan },
      });

      sendSuccess(res, { plan: sub.plan, subscriptionStatus: sub.status });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/cancel",
  requirePermission("org:billing"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const org = await Organization.findById(req.organizationId!);
      if (!org) throw new NotFoundError("Organization not found");

      org.plan = "FREE";
      await org.save();

      const sub = await Subscription.findOneAndUpdate(
        { organizationId: org._id },
        { $set: { plan: "FREE", status: "CANCELED" } },
        { upsert: true, new: true }
      );

      await Payment.create({
        organizationId: org._id,
        subscriptionId: sub._id,
        plan: "FREE",
        amountUsd: 0,
        status: "CANCELED",
        provider: "stripe-test-stub",
        description: "Subscription canceled; downgraded to FREE tier",
      });

      sendSuccess(res, { plan: sub.plan, subscriptionStatus: sub.status });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
