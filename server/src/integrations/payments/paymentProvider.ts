import Stripe from "stripe";
import { env } from "../../config/env.js";

export type PlanTier = "FREE" | "PRO" | "BUSINESS";

export interface CheckoutSessionResult {
  sessionId: string;
  url: string;
  provider: "stripe" | "stripe-test-stub";
}

export interface PaymentProvider {
  createCheckoutSession(params: {
    organizationId: string;
    organizationName: string;
    customerEmail: string;
    plan: Exclude<PlanTier, "FREE">;
    successUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutSessionResult>;
  verifyWebhook(rawBody: Buffer, signature: string | undefined): {
    type: string;
    data: { object: Record<string, unknown> };
  };
}

class StripePaymentProvider implements PaymentProvider {
  private stripe: Stripe | null = env.STRIPE_SECRET_KEY
    ? new Stripe(env.STRIPE_SECRET_KEY)
    : null;

  async createCheckoutSession(params: {
    organizationId: string;
    organizationName: string;
    customerEmail: string;
    plan: Exclude<PlanTier, "FREE">;
    successUrl: string;
    cancelUrl: string;
  }): Promise<CheckoutSessionResult> {
    if (!this.stripe) {
      const stubId = `cs_test_${params.organizationId}_${Date.now()}`;
      return {
        sessionId: stubId,
        url: `${params.successUrl}?session_id=${stubId}&plan=${params.plan}&simulated=true`,
        provider: "stripe-test-stub",
      };
    }

    const priceId = params.plan === "BUSINESS" ? env.STRIPE_PRICE_BUSINESS : env.STRIPE_PRICE_PRO;
    const session = await this.stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: params.customerEmail,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${params.successUrl}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: params.cancelUrl,
      metadata: {
        organizationId: params.organizationId,
        plan: params.plan,
      },
    });

    return {
      sessionId: session.id,
      url: session.url ?? params.successUrl,
      provider: "stripe",
    };
  }

  verifyWebhook(rawBody: Buffer, signature: string | undefined) {
    if (this.stripe && env.STRIPE_WEBHOOK_SECRET && signature) {
      const event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        env.STRIPE_WEBHOOK_SECRET
      );
      return {
        type: event.type,
        data: { object: event.data.object as unknown as Record<string, unknown> },
      };
    }

    const parsed = JSON.parse(rawBody.toString("utf-8")) as {
      type: string;
      data: { object: Record<string, unknown> };
    };
    return parsed;
  }
}

export const paymentProvider: PaymentProvider = new StripePaymentProvider();
