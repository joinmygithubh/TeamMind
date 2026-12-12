import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Settings, Shield, Trash2 } from "lucide-react";
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Button } from "../components/common/Button";
import { useToastStore } from "../components/common/Toast";
import { Card } from "../components/common/UiPrimitives";
import { usePermissionCheck } from "../hooks/usePermissions";
import { api } from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import type { OrganizationSummary, User } from "../types";

export function SettingsPage() {
  const { activeOrg } = useOutletContext<{ activeOrg?: OrganizationSummary }>();
  const { can } = usePermissionCheck(activeOrg);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  const [name, setName] = useState(user?.name ?? "");
  const [orgName, setOrgName] = useState(activeOrg?.name ?? "");
  const [orgDesc, setOrgDesc] = useState(activeOrg?.description ?? "");

  const sessionsQuery = useQuery({
    queryKey: ["auth-sessions"],
    queryFn: async () => {
      const res = await api.get<{
        data: Array<{ _id: string; userAgent: string; ipAddress: string; createdAt: string }>;
      }>("/auth/sessions");
      return res.data.data;
    },
  });

  const updateProfile = useMutation({
    mutationFn: async () => {
      const res = await api.patch<{ data: User }>("/users/me", { name });
      return res.data.data;
    },
    onSuccess: (updated) => {
      setUser(updated);
      pushToast("Profile updated", "success");
    },
  });

  const updateOrg = useMutation({
    mutationFn: async () => {
      await api.patch("/organizations/settings", { name: orgName, description: orgDesc });
    },
    onSuccess: () => {
      pushToast("Organization settings updated", "success");
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });

  const revokeSession = useMutation({
    mutationFn: async (sessionId: string) => {
      await api.delete(`/auth/sessions/${sessionId}`);
    },
    onSuccess: () => {
      pushToast("Session revoked", "info");
      queryClient.invalidateQueries({ queryKey: ["auth-sessions"] });
    },
  });

  async function handleAvatarUpload(file: File) {
    const form = new FormData();
    form.append("avatar", file);
    const res = await api.post<{ data: { avatarUrl: string } }>("/users/me/avatar", form);
    if (user) {
      setUser({ ...user, avatarUrl: res.data.data.avatarUrl });
    }
    pushToast("Avatar uploaded", "success");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[#111827]">
          <Settings className="h-5 w-5 text-[#6366F1]" /> Profile &amp; Organization Settings
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateProfile.mutate();
            }}
            className="space-y-4 text-xs"
          >
            <h2 className="text-sm font-bold text-[#111827]">Your Profile</h2>
            <div>
              <label className="mb-1 block font-medium text-slate-600">Display Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#111827]"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-600">Profile Picture</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => e.target.files?.[0] && handleAvatarUpload(e.target.files[0])}
                className="text-slate-600"
              />
            </div>
            <Button type="submit" size="sm" loading={updateProfile.isPending}>
              Save Profile
            </Button>
          </form>
        </Card>

        {can("org:settings") && (
          <Card className="p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateOrg.mutate();
              }}
              className="space-y-4 text-xs"
            >
              <h2 className="text-sm font-bold text-[#111827]">Organization Settings</h2>
              <div>
                <label className="mb-1 block font-medium text-slate-600">Organization Name</label>
                <input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#111827]"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600">Description</label>
                <input
                  value={orgDesc}
                  onChange={(e) => setOrgDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#111827]"
                />
              </div>
              <Button type="submit" size="sm" loading={updateOrg.isPending}>
                Update Organization
              </Button>
            </form>
          </Card>
        )}
      </div>

      <Card className="p-5 text-xs">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#111827]">
          <Shield className="h-4 w-4 text-[#6366F1]" /> Active Sessions
        </h2>
        <div className="space-y-2">
          {(sessionsQuery.data ?? []).map((s) => (
            <div
              key={s._id}
              className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
            >
              <div>
                <p className="font-semibold text-[#111827]">{s.userAgent.slice(0, 72)}</p>
                <p className="text-[11px] text-slate-500">
                  IP: {s.ipAddress} · Started {new Date(s.createdAt).toLocaleString()}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => revokeSession.mutate(s._id)}>
                <Trash2 className="h-3.5 w-3.5" /> Revoke
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
