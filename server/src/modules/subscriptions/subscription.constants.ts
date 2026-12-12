import type { PlanTier } from "../../integrations/payments/paymentProvider.js";

export interface PlanLimits {
  tier: PlanTier;
  name: string;
  tagline: string;
  recommended?: boolean;
  priceMonthlyUsd: number | null;
  priceYearlyUsd: number | null;
  priceLabel: string;
  maxOrganizationsPerOwner: number;
  maxProjects: number;
  maxStorageBytes: number;
  maxAiRequestsPerMonth: number;
  features: string[];
}

const proMonthly = process.env.PLAN_PRICE_PRO ? Number(process.env.PLAN_PRICE_PRO) : null;
const businessMonthly = process.env.PLAN_PRICE_BUSINESS
  ? Number(process.env.PLAN_PRICE_BUSINESS)
  : null;

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  FREE: {
    tier: "FREE",
    name: "Free",
    tagline: "For small teams exploring an intelligent workspace.",
    priceMonthlyUsd: 0,
    priceYearlyUsd: 0,
    priceLabel: "Free",
    maxOrganizationsPerOwner: 1,
    maxProjects: 3,
    maxStorageBytes: 50 * 1024 * 1024,
    maxAiRequestsPerMonth: 50,
    features: [
      "1 organization workspace",
      "Up to 3 active projects",
      "50 MB document storage",
      "Basic AI assistant (50 requests/mo)",
    ],
  },
  PRO: {
    tier: "PRO",
    name: "Pro",
    tagline: "For growing teams collaborating across projects and AI knowledge.",
    recommended: true,
    priceMonthlyUsd: proMonthly,
    priceYearlyUsd: proMonthly !== null ? Math.round(proMonthly * 10) : null,
    priceLabel: proMonthly !== null ? `$${proMonthly}` : "Configurable",
    maxOrganizationsPerOwner: 5,
    maxProjects: 25,
    maxStorageBytes: 2 * 1024 * 1024 * 1024,
    maxAiRequestsPerMonth: 2000,
    features: [
      "Up to 25 active projects",
      "2 GB secure document storage",
      "Advanced AI assistant & RAG citations",
      "Kanban, Calendar & task automation",
    ],
  },
  BUSINESS: {
    tier: "BUSINESS",
    name: "Business",
    tagline: "For multi-team organizations needing scale and governance.",
    priceMonthlyUsd: businessMonthly,
    priceYearlyUsd: businessMonthly !== null ? Math.round(businessMonthly * 10) : null,
    priceLabel: businessMonthly !== null ? `$${businessMonthly}` : "Configurable",
    maxOrganizationsPerOwner: 25,
    maxProjects: 500,
    maxStorageBytes: 25 * 1024 * 1024 * 1024,
    maxAiRequestsPerMonth: 25000,
    features: [
      "Multiple teams & organizations",
      "Advanced 6-role RBAC permissions",
      "25 GB storage & 25,000 AI requests/mo",
      "Team analytics & audit activity controls",
    ],
  },
};
