import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, Columns3, FolderKanban, LayoutList, Plus, Search, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Button } from "../components/common/Button";
import { useToastStore } from "../components/common/Toast";
import { Badge, Card, EmptyState } from "../components/common/UiPrimitives";
import { usePermissionCheck } from "../hooks/usePermissions";
import { api } from "../services/api";
import type { OrganizationSummary, ProjectItem, TaskItem, TaskPriority, TaskStatus } from "../types";

const KANBAN_COLUMNS: TaskStatus[] = ["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"];

const PRIORITY_TONE: Record<TaskPriority, "neutral" | "indigo" | "amber" | "rose"> = {
  LOW: "neutral",
  MEDIUM: "indigo",
  HIGH: "amber",
  URGENT: "rose",
};

export function ProjectsPage() {
  const { activeOrg } = useOutletContext<{ activeOrg?: OrganizationSummary }>();
  const { can } = usePermissionCheck(activeOrg);
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [viewMode, setViewMode] = useState<"kanban" | "list" | "calendar" | "overview">("kanban");
  const [taskSearch, setTaskSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  const [newProjName, setNewProjName] = useState("");
  const [newProjDesc, setNewProjDesc] = useState("");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>("MEDIUM");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: ["projects", activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const res = await api.get<{ data: ProjectItem[] }>("/projects");
      return res.data.data;
    },
  });

  const currentProjectId = selectedProjectId || projectsQuery.data?.[0]?.id || "";
  const currentProject = projectsQuery.data?.find((p) => p.id === currentProjectId);

  const tasksQuery = useQuery({
    queryKey: ["tasks", activeOrg?.id, currentProjectId],
    enabled: Boolean(activeOrg?.id && currentProjectId),
    queryFn: async () => {
      const res = await api.get<{ data: TaskItem[] }>(`/tasks?projectId=${currentProjectId}`);
      return res.data.data;
    },
  });

  const createProject = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ data: ProjectItem }>("/projects", {
        name: newProjName,
        description: newProjDesc,
      });
      return res.data.data;
    },
    onSuccess: (p) => {
      setNewProjName("");
      setNewProjDesc("");
      setSelectedProjectId(p.id);
      setError(null);
      pushToast(`Project "${p.name}" created`, "success");
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (err: unknown) => {
      setError(
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? "Failed to create project"
      );
    },
  });

  const createTask = useMutation({
    mutationFn: async () => {
      await api.post("/tasks", {
        projectId: currentProjectId,
        title: newTaskTitle,
        priority: newTaskPriority,
        dueDate: newTaskDueDate ? new Date(newTaskDueDate).toISOString() : undefined,
      });
    },
    onSuccess: () => {
      setNewTaskTitle("");
      setNewTaskDueDate("");
      pushToast("Task created", "success");
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  const updateTaskStatus = useMutation({
    mutationFn: async (params: { taskId: string; status: TaskStatus }) => {
      await api.patch(`/tasks/${params.taskId}`, { status: params.status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  const addComment = useMutation({
    mutationFn: async (params: { taskId: string; body: string }) => {
      const res = await api.post<{ data: TaskItem }>(`/tasks/${params.taskId}/comments`, {
        body: params.body,
      });
      return res.data.data;
    },
    onSuccess: (updated) => {
      setCommentBody("");
      setActiveTask(updated);
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const deleteTask = useMutation({
    mutationFn: async (taskId: string) => {
      await api.delete(`/tasks/${taskId}`);
    },
    onSuccess: () => {
      setActiveTask(null);
      pushToast("Task deleted", "info");
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const filteredTasks = (tasksQuery.data ?? []).filter((t) => {
    const matchesSearch =
      !taskSearch.trim() || t.title.toLowerCase().includes(taskSearch.toLowerCase());
    const matchesPriority = !priorityFilter || t.priority === priorityFilter;
    return matchesSearch && matchesPriority;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Projects &amp; Task Board
          </h1>
          <p className="text-xs text-slate-500">
            Manage projects across Kanban, List, Calendar, and Overview modes
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1 text-xs shadow-2xs">
          {[
            { id: "kanban", label: "Kanban", icon: Columns3 },
            { id: "list", label: "List", icon: LayoutList },
            { id: "calendar", label: "Calendar", icon: Calendar },
            { id: "overview", label: "Overview", icon: FolderKanban },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id as typeof viewMode)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                  viewMode === tab.id
                    ? "bg-[#6366F1] text-white"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#111827]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-3">
          <Card className="p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Projects ({projectsQuery.data?.length ?? 0})
            </h2>
            <div className="space-y-2">
              {projectsQuery.data?.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProjectId(p.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    currentProjectId === p.id
                      ? "border-[#6366F1] bg-[#EEF2FF]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-indigo-200"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#111827]">{p.name}</p>
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                    <span>{p.status}</span>
                    <span>
                      {p.completedTaskCount ?? 0}/{p.taskCount ?? 0} tasks
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {can("project:create") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createProject.mutate();
                }}
                className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-4"
              >
                <input
                  required
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="New project name"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#111827]"
                />
                <input
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  placeholder="Description"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#111827]"
                />
                <Button type="submit" loading={createProject.isPending} size="sm" className="w-full">
                  <Plus className="h-3.5 w-3.5" /> Create Project
                </Button>
              </form>
            )}
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-1 items-center gap-2">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Filter tasks..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-8 pr-3 text-xs text-[#111827]"
                />
              </div>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-700"
              >
                <option value="">All Priorities</option>
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
          </div>

          {currentProject && can("task:create") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createTask.mutate();
              }}
              className="flex flex-wrap gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-2xs"
            >
              <input
                required
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder={`Add task to ${currentProject.name}...`}
                className="min-w-[200px] flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827]"
              />
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs text-slate-700"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
              <input
                type="date"
                value={newTaskDueDate}
                onChange={(e) => setNewTaskDueDate(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs text-slate-700"
              />
              <Button type="submit" loading={createTask.isPending} size="sm">
                Add Task
              </Button>
            </form>
          )}

          {!currentProject ? (
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="No project selected"
              description="Create your first project on the left to start organizing tasks."
            />
          ) : viewMode === "kanban" ? (
            <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
              {KANBAN_COLUMNS.map((status) => {
                const colTasks = filteredTasks.filter((t) => t.status === status);
                return (
                  <div
                    key={status}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragTaskId && can("task:update")) {
                        updateTaskStatus.mutate({ taskId: dragTaskId, status });
                        setDragTaskId(null);
                      }
                    }}
                    className="min-h-[340px] rounded-2xl border border-[#E2E8F0] bg-slate-100/70 p-3"
                  >
                    <div className="mb-3 flex items-center justify-between text-[11px] font-semibold text-slate-700">
                      <span>{status.replace("_", " ")}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-slate-500 ring-1 ring-[#E2E8F0]">
                        {colTasks.length}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {colTasks.map((task) => (
                        <div
                          key={task.id}
                          draggable={can("task:update")}
                          onDragStart={() => setDragTaskId(task.id)}
                          onClick={() => setActiveTask(task)}
                          className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs shadow-2xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-sm"
                        >
                          <p className="font-semibold text-[#111827]">{task.title}</p>
                          <div className="mt-2.5 flex items-center justify-between text-[10px]">
                            <Badge tone={PRIORITY_TONE[task.priority]}>{task.priority}</Badge>
                            {task.dueDate && (
                              <span className="text-slate-500">
                                {new Date(task.dueDate).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : viewMode === "list" ? (
            <Card className="space-y-2 p-4">
              {filteredTasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => setActiveTask(task)}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs hover:border-indigo-300"
                >
                  <div>
                    <p className="font-semibold text-[#111827]">{task.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {task.description || "No description"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={PRIORITY_TONE[task.priority]}>{task.priority}</Badge>
                    <Badge tone="neutral">{task.status}</Badge>
                  </div>
                </div>
              ))}
            </Card>
          ) : viewMode === "calendar" ? (
            <Card className="p-5">
              <h3 className="mb-3 text-sm font-semibold text-[#111827]">Scheduled Deadlines</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredTasks
                  .filter((t) => t.dueDate)
                  .map((task) => (
                    <div
                      key={task.id}
                      onClick={() => setActiveTask(task)}
                      className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs hover:border-indigo-300"
                    >
                      <p className="text-[11px] font-semibold text-[#6366F1]">
                        {new Date(task.dueDate!).toLocaleDateString()}
                      </p>
                      <p className="mt-1 font-semibold text-[#111827]">{task.title}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{task.status}</p>
                    </div>
                  ))}
              </div>
            </Card>
          ) : (
            <Card className="p-6 text-xs">
              <h3 className="text-base font-bold text-[#111827]">{currentProject.name}</h3>
              <p className="mt-2 text-slate-600">
                {currentProject.description || "No description provided."}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <span className="text-slate-500">Status</span>
                  <p className="mt-1 font-semibold text-[#111827]">{currentProject.status}</p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <span className="text-slate-500">Priority</span>
                  <p className="mt-1 font-semibold text-[#111827]">{currentProject.priority}</p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <span className="text-slate-500">Progress</span>
                  <p className="mt-1 font-semibold text-[#10B981]">{currentProject.progress}%</p>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>

      {activeTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[#111827]">{activeTask.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Priority: {activeTask.priority} · Status: {activeTask.status}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {can("task:delete") && (
                  <button
                    type="button"
                    onClick={() => deleteTask.mutate(activeTask.id)}
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTask(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Status:</span>
                <select
                  disabled={!can("task:update")}
                  value={activeTask.status}
                  onChange={(e) => {
                    const next = e.target.value as TaskStatus;
                    updateTaskStatus.mutate({ taskId: activeTask.id, status: next });
                    setActiveTask({ ...activeTask, status: next });
                  }}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[#111827]"
                >
                  {KANBAN_COLUMNS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-[#E2E8F0] pt-3">
                <p className="mb-2 font-semibold text-[#111827]">Comments</p>
                <div className="max-h-40 space-y-2 overflow-y-auto">
                  {(activeTask.comments ?? []).map((c) => (
                    <div key={c._id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                      <span className="font-semibold text-[#6366F1]">
                        {c.authorId?.name ?? "Member"}:
                      </span>{" "}
                      <span className="text-slate-700">{c.body}</span>
                    </div>
                  ))}
                </div>
                {can("task:update") && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addComment.mutate({ taskId: activeTask.id, body: commentBody });
                    }}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      required
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="Write a comment..."
                      className="flex-1 rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-[#111827]"
                    />
                    <Button type="submit" size="sm">
                      Post
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
