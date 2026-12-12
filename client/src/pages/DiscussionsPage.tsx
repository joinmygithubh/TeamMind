import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Button } from "../components/common/Button";
import { Card } from "../components/common/UiPrimitives";
import { usePermissionCheck } from "../hooks/usePermissions";
import { api } from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import type { DiscussionItem, OrganizationSummary, ProjectItem } from "../types";

export function DiscussionsPage() {
  const { activeOrg } = useOutletContext<{ activeOrg?: OrganizationSummary }>();
  const { can } = usePermissionCheck(activeOrg);
  const queryClient = useQueryClient();
  const typingUsers = useAuthStore((s) => s.typingUsers);

  const [channel, setChannel] = useState("general");
  const [projectId, setProjectId] = useState("");
  const [body, setBody] = useState("");
  const [summary, setSummary] = useState<{
    summary: string;
    decisions: string[];
    actionItems: string[];
  } | null>(null);

  const projectsQuery = useQuery({
    queryKey: ["projects", activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const res = await api.get<{ data: ProjectItem[] }>("/projects");
      return res.data.data;
    },
  });

  const messagesQuery = useQuery({
    queryKey: ["discussions", activeOrg?.id, channel, projectId],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const params = new URLSearchParams({ channel });
      if (projectId) params.set("projectId", projectId);
      const res = await api.get<{ data: DiscussionItem[] }>(`/discussions?${params.toString()}`);
      return res.data.data;
    },
  });

  const sendMutation = useMutation({
    mutationFn: async () => {
      await api.post("/discussions", {
        channel,
        projectId: projectId || undefined,
        body,
      });
    },
    onSuccess: () => {
      setBody("");
      queryClient.invalidateQueries({ queryKey: ["discussions"] });
    },
  });

  const summarizeMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{
        data: { summary: string; decisions: string[]; actionItems: string[] };
      }>("/ai/summarize-discussion", {
        channel,
        projectId: projectId || undefined,
      });
      return res.data.data;
    },
    onSuccess: (data) => setSummary(data),
  });

  const activeTypers = typingUsers[channel] ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-3">
        <Card className="p-4 text-xs">
          <h2 className="mb-3 font-semibold text-[#111827]">Channels</h2>
          {["general", "engineering", "standup"].map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => {
                setChannel(ch);
                setSummary(null);
              }}
              className={`mb-1 block w-full rounded-xl px-3 py-2 text-left font-medium transition ${
                channel === ch
                  ? "bg-[#EEF2FF] text-[#4F46E5]"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              # {ch}
            </button>
          ))}

          <div className="mt-4 border-t border-[#E2E8F0] pt-3">
            <label className="mb-1 block text-[11px] font-medium text-slate-500">
              Filter by Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[#111827]"
            >
              <option value="">All Projects</option>
              {projectsQuery.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </Card>
      </div>

      <Card className="flex flex-col p-5 lg:col-span-9">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#6366F1]" />
            <h1 className="text-sm font-bold text-[#111827]">#{channel}</h1>
          </div>
          <Button
            variant="ai"
            size="sm"
            loading={summarizeMutation.isPending}
            onClick={() => summarizeMutation.mutate()}
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Summarize Thread
          </Button>
        </div>

        {summary && (
          <div className="mb-4 rounded-xl border border-violet-200 bg-violet-50/70 p-4 text-xs">
            <p className="font-semibold text-[#7C3AED]">AI Discussion Summary</p>
            <p className="mt-1 text-slate-700">{summary.summary}</p>
            {summary.decisions.length > 0 && (
              <div className="mt-2">
                <p className="font-semibold text-[#10B981]">Decisions:</p>
                <ul className="list-disc pl-4 text-slate-700">
                  {summary.decisions.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
            {summary.actionItems.length > 0 && (
              <div className="mt-2">
                <p className="font-semibold text-amber-700">Action Items:</p>
                <ul className="list-disc pl-4 text-slate-700">
                  {summary.actionItems.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div
          className="mb-4 flex-1 space-y-2.5 overflow-y-auto"
          style={{ minHeight: "320px", maxHeight: "460px" }}
        >
          {(messagesQuery.data ?? []).map((m) => (
            <div key={m.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
              <div className="flex justify-between text-[11px] text-slate-500">
                <span className="font-semibold text-[#4F46E5]">
                  {m.authorId?.name ?? "Member"}
                </span>
                <span>{new Date(m.createdAt).toLocaleString()}</span>
              </div>
              <p className="mt-1 text-slate-700">{m.body}</p>
            </div>
          ))}
          {messagesQuery.data?.length === 0 && (
            <p className="py-10 text-center text-xs text-slate-400">
              No messages in #{channel} yet. Start the conversation below.
            </p>
          )}
        </div>

        {activeTypers.length > 0 && (
          <p className="mb-2 text-[11px] italic text-slate-500">
            {activeTypers.join(", ")} typing...
          </p>
        )}

        {can("discussion:write") && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMutation.mutate();
            }}
            className="flex gap-2"
          >
            <input
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={`Message #${channel}...`}
              className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#111827] focus:border-[#6366F1] focus:outline-none"
            />
            <Button type="submit" loading={sendMutation.isPending} size="sm">
              <Send className="h-3.5 w-3.5" /> Send
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
