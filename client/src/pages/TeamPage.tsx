import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shield, Trash2, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Button } from "../components/common/Button";
import { useToastStore } from "../components/common/Toast";
import { Badge, Card } from "../components/common/UiPrimitives";
import { usePermissionCheck } from "../hooks/usePermissions";
import { api } from "../services/api";
import type { OrgRole, OrganizationSummary } from "../types";

const ASSIGNABLE_ROLES: OrgRole[] = [
  "ORG_ADMIN",
  "PROJECT_MANAGER",
  "TEAM_MEMBER",
  "VIEWER",
];

export function TeamPage() {
  const { activeOrg } = useOutletContext<{ activeOrg?: OrganizationSummary }>();
  const { can } = usePermissionCheck(activeOrg);
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("TEAM_MEMBER");
  const [feedback, setFeedback] = useState<string | null>(null);

  const membersQuery = useQuery({
    queryKey: ["org-members", activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const res = await api.get<{
        data: Array<{
          id: string;
          role: OrgRole;
          user: { id: string; name: string; email: string };
        }>;
      }>("/organizations/members");
      return res.data.data;
    },
  });

  const myInvitesQuery = useQuery({
    queryKey: ["my-invitations"],
    queryFn: async () => {
      const res = await api.get<{
        data: Array<{
          _id: string;
          role: OrgRole;
          organizationId: { name: string };
        }>;
      }>("/organizations/invitations/me");
      return res.data.data;
    },
  });

  const activityQuery = useQuery({
    queryKey: ["org-activity", activeOrg?.id],
    enabled: Boolean(activeOrg?.id),
    queryFn: async () => {
      const res = await api.get<{
        data: Array<{ _id: string; action: string; createdAt: string; actorId?: { name: string } }>;
      }>("/organizations/activity");
      return res.data.data;
    },
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      await api.post("/organizations/invitations", { email: inviteEmail, role: inviteRole });
    },
    onSuccess: () => {
      setInviteEmail("");
      setFeedback("Invitation dispatched.");
      pushToast("Team invitation sent", "success");
      queryClient.invalidateQueries({ queryKey: ["org-activity"] });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async (params: { membershipId: string; role: OrgRole }) => {
      await api.patch(`/organizations/members/${params.membershipId}`, { role: params.role });
    },
    onSuccess: () => {
      pushToast("Member role updated", "success");
      queryClient.invalidateQueries({ queryKey: ["org-members"] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (membershipId: string) => {
      await api.delete(`/organizations/members/${membershipId}`);
    },
    onSuccess: () => {
      pushToast("Member removed", "info");
      queryClient.invalidateQueries({ queryKey: ["org-members"] });
    },
  });

  const respondMutation = useMutation({
    mutationFn: async (params: { invitationId: string; action: "ACCEPT" | "REJECT" }) => {
      await api.post("/organizations/invitations/respond", params);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-invitations"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        {(myInvitesQuery.data?.length ?? 0) > 0 && (
          <Card className="border-indigo-200 bg-[#EEF2FF] p-4 text-xs">
            <p className="mb-2 font-semibold text-[#172554]">Your Pending Invitations</p>
            {myInvitesQuery.data?.map((inv) => (
              <div key={inv._id} className="flex items-center justify-between py-1">
                <span className="font-medium text-[#111827]">
                  {inv.organizationId?.name} ({inv.role})
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => respondMutation.mutate({ invitationId: inv._id, action: "ACCEPT" })}
                  >
                    Accept
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => respondMutation.mutate({ invitationId: inv._id, action: "REJECT" })}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </Card>
        )}

        <Card className="p-5">
          <h1 className="mb-4 flex items-center gap-2 text-base font-bold text-[#111827]">
            <Users className="h-4 w-4 text-[#6366F1]" />
            Team Members ({membersQuery.data?.length ?? 0})
          </h1>

          <div className="space-y-2">
            {(membersQuery.data ?? []).map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#111827]">{m.user.name}</p>
                  <p className="text-[11px] text-slate-500">{m.user.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {can("member:manage") && m.role !== "ORG_OWNER" ? (
                    <>
                      <select
                        value={m.role}
                        onChange={(e) =>
                          updateRoleMutation.mutate({
                            membershipId: m.id,
                            role: e.target.value as OrgRole,
                          })
                        }
                        className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[#111827]"
                      >
                        {ASSIGNABLE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeMutation.mutate(m.id)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <Badge tone="indigo">{m.role}</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>

          {can("member:invite") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                inviteMutation.mutate();
              }}
              className="mt-5 flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-4 text-xs"
            >
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Invite teammate by email"
                className="min-w-[180px] flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#111827]"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#111827]"
              >
                {ASSIGNABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" loading={inviteMutation.isPending}>
                <UserPlus className="h-3.5 w-3.5" /> Invite
              </Button>
              {feedback && <p className="w-full text-[#10B981]">{feedback}</p>}
            </form>
          )}
        </Card>
      </div>

      <div className="space-y-4 lg:col-span-5">
        <Card className="p-5 text-xs">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#111827]">
            <Shield className="h-4 w-4 text-[#6366F1]" />
            6-Role RBAC &amp; Organization Activity
          </h2>
          <ul className="mb-4 space-y-1.5 text-slate-600">
            <li>
              <strong className="text-[#111827]">SUPER_ADMIN / ORG_OWNER:</strong> Full billing, org
              settings, members, projects, docs, AI.
            </li>
            <li>
              <strong className="text-[#111827]">ORG_ADMIN:</strong> Org settings, invite/manage
              members, all workspace resources.
            </li>
            <li>
              <strong className="text-[#111827]">PROJECT_MANAGER:</strong> Create/manage projects,
              tasks, and documents.
            </li>
            <li>
              <strong className="text-[#111827]">TEAM_MEMBER:</strong> Create/update tasks, upload
              docs, write discussions, AI suggestions.
            </li>
            <li>
              <strong className="text-[#111827]">VIEWER:</strong> Read workspace resources and query
              AI Assistant.
            </li>
          </ul>
          <div className="max-h-60 space-y-1.5 overflow-y-auto border-t border-[#E2E8F0] pt-3">
            {(activityQuery.data ?? []).map((a) => (
              <div key={a._id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                <span className="font-semibold text-[#111827]">{a.action}</span>
                <p className="text-[11px] text-slate-500">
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
