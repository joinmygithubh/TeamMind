import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { Button } from "../components/common/Button";
import { Card, EmptyState } from "../components/common/UiPrimitives";
import { api } from "../services/api";
import type { NotificationItem, OrganizationSummary } from "../types";

export function NotificationsPage() {
  const { activeOrg } = useOutletContext<{ activeOrg?: OrganizationSummary }>();
  const queryClient = useQueryClient();

  const notifQuery = useQuery({
    queryKey: ["notifications", activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const res = await api.get<{
        data: { notifications: NotificationItem[]; unreadCount: number };
      }>("/notifications");
      return res.data.data;
    },
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/notifications/${id}/read`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      await api.post("/notifications/read-all");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[#111827]">
            <Bell className="h-5 w-5 text-[#6366F1]" /> Notifications
          </h1>
          <p className="text-xs text-slate-500">
            {notifQuery.data?.unreadCount ?? 0} unread in {activeOrg?.name}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => markAllRead.mutate()}>
          <CheckCheck className="h-3.5 w-3.5" /> Mark all read
        </Button>
      </div>

      {notifQuery.data?.notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="All caught up"
          description="You have no notifications at the moment."
        />
      ) : (
        <Card className="space-y-2 p-4">
          {(notifQuery.data?.notifications ?? []).map((n) => (
            <div
              key={n._id}
              className={`flex items-center justify-between gap-4 rounded-xl border p-3.5 text-xs ${
                n.readAt
                  ? "border-[#E2E8F0] bg-[#F8FAFC] text-slate-500"
                  : "border-indigo-200 bg-[#EEF2FF] text-[#111827]"
              }`}
            >
              <div>
                <p className="font-semibold">{n.title}</p>
                <p className="mt-0.5 text-[11px] opacity-85">{n.body}</p>
              </div>
              {!n.readAt && (
                <Button variant="secondary" size="sm" onClick={() => markRead.mutate(n._id)}>
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
