import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  FileText,
  FolderKanban,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Button } from "../components/common/Button";
import { Badge, Card, Skeleton } from "../components/common/UiPrimitives";
import { api } from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import type { OrganizationSummary, ProjectItem, TaskItem } from "../types";

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const { activeOrg } = useOutletContext<{ activeOrg?: OrganizationSummary }>();
  const [days, setDays] = useState(30);
  const [projectId, setProjectId] = useState("");

  const projectsQuery = useQuery({
    queryKey: ["projects", activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const res = await api.get<{ data: ProjectItem[] }>("/projects");
      return res.data.data;
    },
  });

  const myTasksQuery = useQuery({
    queryKey: ["tasks", "mine", activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const res = await api.get<{ data: TaskItem[] }>("/tasks?mine=true");
      return res.data.data;
    },
  });

  const dashboardQuery = useQuery({
    queryKey: ["dashboard", activeOrg?.id, days, projectId],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const params = new URLSearchParams({ days: String(days) });
      if (projectId) params.set("projectId", projectId);
      const res = await api.get<{
        data: {
          kpis: {
            totalProjects: number;
            activeProjects: number;
            completedProjects: number;
            pendingTasks: number;
            overdueTasksCount: number;
            teamMembersCount: number;
          };
          charts: {
            tasksByStatus: Array<{ status: string; count: number }>;
            tasksByPriority: Array<{ priority: string; count: number }>;
          };
          overdueTasks: Array<{ _id: string; title: string; dueDate: string }>;
          upcomingDeadlines: Array<{ _id: string; title: string; dueDate: string; status: string }>;
          recentActivity: Array<{
            _id: string;
            action: string;
            createdAt: string;
            actorId?: { name: string };
          }>;
          recentDocuments: Array<{ _id: string; title: string; status: string; chunkCount: number }>;
          aiInsights: string[];
        };
      }>(`/dashboard?${params.toString()}`);
      return res.data.data;
    },
  });

  const data = dashboardQuery.data;
  const maxStatusCount = Math.max(1, ...(data?.charts.tasksByStatus.map((s) => s.count) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Welcome back, {user?.name?.split(" ")[0] ?? "there"}
          </h1>
          <p className="text-xs text-[#64748B]">
            {activeOrg?.name ?? "Organization"} · Role: {activeOrg?.role ?? "MEMBER"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>

          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A]"
          >
            <option value="">All Projects</option>
            {projectsQuery.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <Link to="/app/ai">
            <Button variant="ai" size="sm">
              <Sparkles className="h-3.5 w-3.5" />
              Ask AI Assistant
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {dashboardQuery.isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="p-4">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-3 h-7 w-12" />
              </Card>
            ))
          : [
              { label: "Total Projects", value: data?.kpis.totalProjects ?? 0, icon: FolderKanban, tone: "text-[#6366F1]" },
              { label: "Active Projects", value: data?.kpis.activeProjects ?? 0, icon: FolderKanban, tone: "text-[#6366F1]" },
              { label: "Completed", value: data?.kpis.completedProjects ?? 0, icon: CheckCircle2, tone: "text-[#10B981]" },
              { label: "Pending Tasks", value: data?.kpis.pendingTasks ?? 0, icon: CalendarClock, tone: "text-[#F59E0B]" },
              { label: "Overdue Tasks", value: data?.kpis.overdueTasksCount ?? 0, icon: AlertTriangle, tone: "text-[#EF4444]" },
              { label: "Team Members", value: data?.kpis.teamMembersCount ?? 0, icon: Users, tone: "text-[#6366F1]" },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label} hover className="p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#64748B]">{kpi.label}</span>
                    <Icon className={`h-4 w-4 ${kpi.tone}`} />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-[#0F172A]">{kpi.value}</p>
                </Card>
              );
            })}
      </div>

      {/* Project Progress + AI Insights */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Project Progress</h2>
            <Link to="/app/projects" className="text-xs font-medium text-[#6366F1] hover:underline">
              Open Kanban →
            </Link>
          </div>
          <div className="space-y-3.5">
            {(projectsQuery.data ?? []).slice(0, 4).map((p) => (
              <div key={p.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F172A]">{p.name}</span>
                  <span className="text-[#64748B]">
                    {p.completedTaskCount ?? 0}/{p.taskCount ?? 0} tasks · {p.progress}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#6366F1] transition-all duration-300"
                    style={{ width: `${Math.max(4, p.progress)}%` }}
                  />
                </div>
              </div>
            ))}
            {(!projectsQuery.data || projectsQuery.data.length === 0) && (
              <p className="py-6 text-center text-xs text-[#64748B]">
                No active projects yet. Create one to start tracking progress.
              </p>
            )}
          </div>

          <div className="mt-6 border-t border-[#E2E8F0] pt-4">
            <p className="mb-3 text-xs font-semibold text-[#64748B]">Tasks by Status</p>
            <div className="space-y-2.5">
              {(data?.charts.tasksByStatus ?? []).map((item) => (
                <div key={item.status} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#64748B]">
                      {item.status.replace("_", " ")}
                    </span>
                    <span className="font-semibold text-[#0F172A]">{item.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#10B981]"
                      style={{ width: `${Math.round((item.count / maxStatusCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <div className="flex flex-col justify-between rounded-2xl border border-violet-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                AI Workspace Insights
              </h2>
              <Badge tone="violet">AI Highlights</Badge>
            </div>
            <ul className="space-y-2.5 text-xs text-[#0F172A]">
              {(data?.aiInsights ?? ["Gathering live insights from your organization..."]).map(
                (insight, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl border border-violet-100 bg-gradient-to-r from-[#EEF2FF]/70 to-violet-50/70 p-3 leading-relaxed"
                  >
                    {insight}
                  </li>
                )
              )}
            </ul>
          </div>

          <div className="mt-5 border-t border-[#E2E8F0] pt-4">
            <p className="mb-2.5 text-xs font-semibold text-[#64748B]">Quick Actions</p>
            <div className="flex flex-wrap gap-2">
              <Link to="/app/projects">
                <Button variant="secondary" size="sm">
                  <Plus className="h-3.5 w-3.5" /> New Project
                </Button>
              </Link>
              <Link to="/app/documents">
                <Button variant="secondary" size="sm">
                  <FileText className="h-3.5 w-3.5" /> Upload Doc
                </Button>
              </Link>
              <Link to="/app/ai">
                <Button variant="ai" size="sm">
                  <Sparkles className="h-3.5 w-3.5" /> Open AI Chat
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* My Tasks + Deadlines + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
              <CheckSquare className="h-4 w-4 text-[#6366F1]" /> My Tasks
            </h3>
            <Link to="/app/tasks" className="text-[11px] font-medium text-[#6366F1] hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-2 text-xs">
            {(myTasksQuery.data ?? []).slice(0, 5).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5"
              >
                <span className="truncate font-medium text-[#0F172A]">{t.title}</span>
                <Badge tone={t.status === "COMPLETED" ? "emerald" : "indigo"}>{t.status}</Badge>
              </div>
            ))}
            {(!myTasksQuery.data || myTasksQuery.data.length === 0) && (
              <p className="text-xs text-[#64748B]">No tasks assigned to you yet.</p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-3 text-sm font-semibold text-[#0F172A]">
            Overdue &amp; Upcoming Deadlines
          </h3>
          <div className="space-y-2 text-xs">
            {data?.overdueTasks.map((t) => (
              <div key={t._id} className="rounded-xl border border-rose-200 bg-rose-50/70 p-2.5">
                <p className="font-medium text-[#EF4444]">{t.title}</p>
                <p className="text-[11px] text-rose-600">
                  Overdue · {new Date(t.dueDate).toLocaleDateString()}
                </p>
              </div>
            ))}
            {data?.upcomingDeadlines.map((t) => (
              <div key={t._id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                <p className="font-medium text-[#0F172A]">{t.title}</p>
                <p className="text-[11px] text-[#64748B]">
                  Due {new Date(t.dueDate).toLocaleDateString()} · {t.status}
                </p>
              </div>
            ))}
            {!data?.overdueTasks.length && !data?.upcomingDeadlines.length && (
              <p className="text-xs text-[#64748B]">No upcoming deadlines.</p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-3 text-sm font-semibold text-[#0F172A]">Recent Activity</h3>
          <div className="space-y-2 text-xs">
            {data?.recentActivity.map((a) => (
              <div key={a._id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                <p className="font-medium text-[#0F172A]">{a.action}</p>
                <p className="text-[11px] text-[#64748B]">
                  {a.actorId?.name ?? "System"} · {new Date(a.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
