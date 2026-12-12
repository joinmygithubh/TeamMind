import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CreditCard } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { Button } from "../components/common/Button";
import { useToastStore } from "../components/common/Toast";
import { Badge, Card } from "../components/common/UiPrimitives";
import { usePermissionCheck } from "../hooks/usePermissions";
import { api } from "../services/api";
import type { OrganizationSummary } from "../types";

export function BillingPage() {
  const { activeOrg } = useOutletContext<{ activeOrg?: OrganizationSummary }>();
  const { can } = usePermissionCheck(activeOrg);
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  const billingQuery = useQuery({
    queryKey: ["billing-overview", activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const res = await api.get<{
        data: {
          currentPlan: "FREE" | "PRO" | "BUSINESS";
          subscriptionStatus: string;
          limits: { maxProjects: number; maxStorageBytes: number; maxAiRequestsPerMonth: number };
          allPlans: Record<
            "FREE" | "PRO" | "BUSINESS",
            {
              name: string;
              priceMonthlyUsd: number | null;
              priceLabel: string;
              features: string[];
            }
          >;
          usage: {
            projects: number;
            documents: number;
            storageUsedBytes: number;
            aiRequestsThisMonth: number;
          };
          history: Array<{
            _id: string;
            plan: string;
            amountUsd: number;
            status: string;
            description: string;
            createdAt: string;
          }>;
        };
      }>("/subscriptions/overview");
      return res.data.data;
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: async (plan: "PRO" | "BUSINESS") => {
      const res = await api.post<{ data: { url: string; provider: string } }>(
        "/subscriptions/checkout",
        { plan }
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      if (data.provider === "stripe" && data.url.startsWith("http")) {
        window.location.href = data.url;
        return;
      }
      pushToast("Subscription updated", "success");
      queryClient.invalidateQueries({ queryKey: ["billing-overview"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await api.post("/subscriptions/cancel");
    },
    onSuccess: () => {
      pushToast("Subscription downgraded to FREE", "info");
      queryClient.invalidateQueries({ queryKey: ["billing-overview"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });

  const data = billingQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[#111827]">
            <CreditCard className="h-5 w-5 text-[#6366F1]" /> Subscription &amp; Usage
          </h1>
          <p className="text-xs text-slate-500">
            Active plan: <strong className="text-[#111827]">{data?.currentPlan ?? "FREE"}</strong>{" "}
            ({data?.subscriptionStatus ?? "ACTIVE"})
          </p>
        </div>
        {can("org:billing") && data?.currentPlan !== "FREE" && (
          <Button variant="danger" size="sm" onClick={() => cancelMutation.mutate()}>
            Cancel Subscription
          </Button>
        )}
      </div>

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-4 text-xs">
              <p className="text-slate-500">Projects Usage</p>
              <p className="mt-1 text-lg font-bold text-[#111827]">
                {data.usage.projects} / {data.limits.maxProjects}
              </p>
            </Card>
            <Card className="p-4 text-xs">
              <p className="text-slate-500">AI Requests (Month)</p>
              <p className="mt-1 text-lg font-bold text-[#111827]">
                {data.usage.aiRequestsThisMonth} / {data.limits.maxAiRequestsPerMonth}
              </p>
            </Card>
            <Card className="p-4 text-xs">
              <p className="text-slate-500">Document Storage</p>
              <p className="mt-1 text-lg font-bold text-[#111827]">
                {(data.usage.storageUsedBytes / (1024 * 1024)).toFixed(2)} MB /{" "}
                {Math.round(data.limits.maxStorageBytes / (1024 * 1024))} MB
              </p>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {(["FREE", "PRO", "BUSINESS"] as const).map((tier) => {
              const plan = data.allPlans[tier];
              const isCurrent = data.currentPlan === tier;
              const priceText =
                tier === "FREE"
                  ? "$0"
                  : plan.priceMonthlyUsd !== null
                    ? `$${plan.priceMonthlyUsd}`
                    : plan.priceLabel;

              return (
                <div
                  key={tier}
                  className={`flex flex-col justify-between rounded-2xl border p-6 text-xs ${
                    isCurrent
                      ? "border-[#6366F1] bg-[#EEF2FF]/60"
                      : "border-[#E2E8F0] bg-white"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#111827]">{plan.name}</h2>
                      <span className="text-lg font-bold text-[#111827]">
                        {priceText}
                        {plan.priceMonthlyUsd !== null && (
                          <span className="text-xs font-normal text-slate-500">/mo</span>
                        )}
                      </span>
                    </div>
                    <ul className="mt-4 space-y-2 text-slate-700">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-[#10B981]" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6">
                    {isCurrent ? (
                      <Badge tone="indigo" className="w-full justify-center py-2">
                        Current Plan
                      </Badge>
                    ) : tier !== "FREE" && can("org:billing") ? (
                      <Button
                        className="w-full"
                        loading={checkoutMutation.isPending}
                        onClick={() => checkoutMutation.mutate(tier)}
                      >
                        Upgrade to {plan.name}
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <Card className="p-5 text-xs">
            <h3 className="mb-3 text-sm font-bold text-[#111827]">Billing History</h3>
            <div className="space-y-2">
              {data.history.map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                >
                  <div>
                    <p className="font-semibold text-[#111827]">{item.description}</p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#111827]">${item.amountUsd}</p>
                    <Badge tone="emerald">{item.status}</Badge>
                  </div>
                </div>
              ))}
              {data.history.length === 0 && (
                <p className="text-slate-500">No billing transactions yet.</p>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
