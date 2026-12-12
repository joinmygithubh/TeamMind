import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckSquare } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { Badge, Card, EmptyState } from "../components/common/UiPrimitives";
import { api } from "../services/api";
import type { OrganizationSummary, TaskItem, TaskStatus } from "../types";

export function MyTasksPage() {
  const { activeOrg } = useOutletContext<{ activeOrg?: OrganizationSummary }>();
  const queryClient = useQueryClient();

  const tasksQuery = useQuery({
    queryKey: ["tasks", "mine", activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const res = await api.get<{ data: TaskItem[] }>("/tasks?mine=true");
      return res.data.data;
    },
  });

  const updateStatus = useMutation({
    mutationFn: async (params: { id: string; status: TaskStatus }) => {
      await api.patch(`/tasks/${params.id}`, { status: params.status });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[#111827]">
          <CheckSquare className="h-5 w-5 text-[#6366F1]" /> My Assigned Tasks
        </h1>
        <p className="text-xs text-slate-500">Tasks assigned to you in {activeOrg?.name}</p>
      </div>

      {tasksQuery.data?.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No assigned tasks"
          description="Tasks assigned to you across projects will appear here."
        />
      ) : (
        <Card className="space-y-2 p-4">
          {(tasksQuery.data ?? []).map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
            >
              <div>
                <p className="font-semibold text-[#111827]">{t.title}</p>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                  <span>
                    Project: {typeof t.projectId === "object" ? t.projectId.name : t.projectId}
                  </span>
                  <Badge tone="indigo">{t.priority}</Badge>
                </div>
              </div>
              <select
                value={t.status}
                onChange={(e) =>
                  updateStatus.mutate({ id: t.id, status: e.target.value as TaskStatus })
                }
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#111827]"
              >
                <option value="BACKLOG">BACKLOG</option>
                <option value="TODO">TODO</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="IN_REVIEW">IN_REVIEW</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
