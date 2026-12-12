import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Bot,
  Building2,
  CheckSquare,
  ChevronDown,
  CreditCard,
  FileText,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { BrandLogo } from "../components/common/BrandLogo";
import { Button } from "../components/common/Button";
import { useToastStore } from "../components/common/Toast";
import { useWorkspaceSocket } from "../hooks/useSocket";
import { api } from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import type { NotificationItem, OrganizationSummary } from "../types";

export function WorkspaceLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const user = useAuthStore((s) => s.user);
  const activeOrgId = useAuthStore((s) => s.activeOrgId);
  const setActiveOrgId = useAuthStore((s) => s.setActiveOrgId);
  const clearSession = useAuthStore((s) => s.clearSession);
  const presenceUsers = useAuthStore((s) => s.presenceUsers);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewOrg, setShowNewOrg] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useWorkspaceSocket();

  const orgsQuery = useQuery({
    queryKey: ["organizations"],
    queryFn: async () => {
      const res = await api.get<{ data: OrganizationSummary[] }>("/organizations");
      return res.data.data;
    },
  });

  useEffect(() => {
    if (orgsQuery.data?.length && !activeOrgId) {
      setActiveOrgId(orgsQuery.data[0].id);
    }
  }, [orgsQuery.data, activeOrgId, setActiveOrgId]);

  const activeOrg = orgsQuery.data?.find((o) => o.id === activeOrgId) ?? orgsQuery.data?.[0];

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

  const searchResults = useQuery({
    queryKey: ["global-search", activeOrg?.id, searchQuery],
    enabled: searchOpen && Boolean(activeOrg?.id) && searchQuery.trim().length >= 2,
    queryFn: async () => {
      const res = await api.get<{
        data: {
          projects: Array<{ id: string; name: string; status: string }>;
          tasks: Array<{ id: string; title: string; status: string }>;
          documents: Array<{ id: string; title: string; status: string }>;
          discussions: Array<{ id: string; body: string; channel: string }>;
          members: Array<{ role: string; user: { name: string; email: string } }>;
        };
      }>(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      return res.data.data;
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleLogout() {
    await api.post("/auth/logout").catch(() => undefined);
    clearSession();
    queryClient.clear();
    navigate("/", { replace: true });
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    const res = await api.post<{ data: OrganizationSummary }>("/organizations", {
      name: newOrgName.trim(),
    });
    setNewOrgName("");
    setShowNewOrg(false);
    await queryClient.invalidateQueries({ queryKey: ["organizations"] });
    setActiveOrgId(res.data.data.id);
    pushToast(`Switched to ${res.data.data.name}`, "success");
  }

  const navLinks = [
    { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/tasks", label: "My Tasks", icon: CheckSquare },
    { to: "/app/projects", label: "Projects", icon: FolderKanban },
    { to: "/app/documents", label: "Documents", icon: FileText },
    { to: "/app/discussions", label: "Discussions", icon: MessageSquare },
    { to: "/app/ai", label: "AI Assistant", icon: Bot, isAi: true },
    { to: "/app/team", label: "Team Members", icon: Users },
    { to: "/app/notifications", label: "Notifications", icon: Bell },
    { to: "/app/settings", label: "Settings", icon: Settings },
    { to: "/app/billing", label: "Billing", icon: CreditCard },
  ];

  const initials = (user?.name ?? "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#111827] text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4">
        <Link to="/app/dashboard" className="flex items-center gap-2">
          <BrandLogo darkText={false} size="sm" />
          <span className="rounded-full bg-[#172554] px-2 py-0.5 text-[10px] font-semibold text-[#60A5FA]">
            {activeOrg?.plan ?? "FREE"}
          </span>
        </Link>
        <button
          type="button"
          aria-label="Close Sidebar"
          onClick={() => setMobileOpen(false)}
          className="text-slate-400 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-slate-800 p-3.5">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-400">
          <span className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-[#60A5FA]" /> Organization
          </span>
          <button
            type="button"
            onClick={() => setShowNewOrg((v) => !v)}
            className="text-[#60A5FA] hover:text-white"
          >
            + New
          </button>
        </div>

        <select
          aria-label="Active Organization"
          value={activeOrg?.id ?? ""}
          onChange={(e) => {
            setActiveOrgId(e.target.value);
            queryClient.invalidateQueries();
          }}
          className="w-full rounded-xl border border-[#263247] bg-[#0B1020] px-2.5 py-2 text-xs font-medium text-white focus:border-[#6366F1] focus:outline-none"
        >
          {orgsQuery.data?.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name} ({org.role})
            </option>
          ))}
        </select>

        {showNewOrg && (
          <form onSubmit={handleCreateOrg} className="mt-2 flex gap-1.5">
            <input
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="New org name"
              className="min-w-0 flex-1 rounded-lg border border-[#263247] bg-[#0B1020] px-2.5 py-1.5 text-xs text-white focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#6366F1] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#4F46E5]"
            >
              Add
            </button>
          </form>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Workspace Navigation">
        {navLinks.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition ${
                  isActive
                    ? item.isAi
                      ? "bg-[#7C3AED]/20 text-violet-200 ring-1 ring-violet-500/30"
                      : "bg-[#6366F1] text-white shadow-sm"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-white"
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              {item.to === "/app/notifications" && (notifQuery.data?.unreadCount ?? 0) > 0 && (
                <span className="rounded-full bg-[#6366F1] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {notifQuery.data?.unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3.5">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>Online in Workspace</span>
          <span className="flex items-center gap-1.5 font-medium text-[#10B981]">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            {presenceUsers.length || 1} active
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#111827]">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex lg:hidden"
          >
            <motion.div
              initial={{ x: -256 }}
              animate={{ x: 0 }}
              exit={{ x: -256 }}
              transition={{ duration: 0.2 }}
              className="w-64"
            >
              {sidebarContent}
            </motion.div>
            <div className="flex-1 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open Menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[#E2E8F0] p-2 text-slate-700 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex w-48 items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs text-slate-500 transition hover:border-indigo-300 sm:w-72"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                Global search...
              </span>
              <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 ring-1 ring-[#E2E8F0]">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Button variant="primary" size="sm" onClick={() => setQuickCreateOpen((v) => !v)}>
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Quick Create</span>
              </Button>

              {quickCreateOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 text-xs shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      navigate("/app/projects");
                    }}
                    className="block w-full rounded-lg px-3 py-2 text-left font-medium text-slate-700 hover:bg-[#EEF2FF] hover:text-[#4F46E5]"
                  >
                    + New Project / Task
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      navigate("/app/documents");
                    }}
                    className="block w-full rounded-lg px-3 py-2 text-left font-medium text-slate-700 hover:bg-[#EEF2FF] hover:text-[#4F46E5]"
                  >
                    + Upload Document
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      navigate("/app/ai");
                    }}
                    className="block w-full rounded-lg px-3 py-2 text-left font-medium text-[#7C3AED] hover:bg-violet-50"
                  >
                    + Ask AI Assistant
                  </button>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                aria-label="Notification Center"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border border-[#E2E8F0] bg-white p-2 text-slate-600 transition hover:border-indigo-300 hover:text-[#111827]"
              >
                <Bell className="h-4 w-4" />
                {(notifQuery.data?.unreadCount ?? 0) > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#6366F1] text-[9px] font-bold text-white">
                    {notifQuery.data?.unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xl">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#111827]">Notifications</span>
                    <Link
                      to="/app/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-medium text-[#6366F1] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {notifQuery.data?.notifications.slice(0, 5).map((n) => (
                      <div
                        key={n._id}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
                      >
                        <p className="font-semibold text-[#111827]">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-600">{n.body}</p>
                      </div>
                    ))}
                    {(!notifQuery.data?.notifications ||
                      notifQuery.data.notifications.length === 0) && (
                      <p className="py-4 text-center text-xs text-slate-400">All caught up!</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                aria-label="Help"
                onClick={() => setHelpOpen((v) => !v)}
                className="rounded-xl border border-[#E2E8F0] bg-white p-2 text-slate-600 transition hover:border-indigo-300 hover:text-[#111827]"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
              {helpOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-xs shadow-xl">
                  <p className="font-semibold text-[#111827]">Workspace Shortcuts</p>
                  <ul className="mt-2 space-y-1.5 text-slate-600">
                    <li>• Press Ctrl+K for global search</li>
                    <li>• Drag Kanban cards to update status</li>
                    <li>• Review AI task suggestions before saving</li>
                  </ul>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs transition hover:border-indigo-300"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#172554] text-[10px] font-semibold text-white">
                  {initials}
                </span>
                <span className="hidden font-medium text-[#111827] md:inline">{user?.name}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E2E8F0] bg-white p-2 text-xs shadow-xl">
                  <div className="border-b border-[#E2E8F0] px-3 py-2">
                    <p className="font-semibold text-[#111827]">{user?.name}</p>
                    <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/app/settings");
                    }}
                    className="mt-1 block w-full rounded-lg px-3 py-2 text-left font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Profile &amp; Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate("/app/billing");
                    }}
                    className="block w-full rounded-lg px-3 py-2 text-left font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Billing &amp; Usage
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Log Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet context={{ activeOrg }} />
        </main>
      </div>

      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 px-4 pt-20 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xl">
            <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects, tasks, documents, discussions, members..."
                className="flex-1 bg-transparent text-sm text-[#111827] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 max-h-80 space-y-2 overflow-y-auto text-xs">
              {searchResults.isLoading && <p className="text-slate-500">Searching...</p>}
              {searchResults.data && (
                <>
                  {searchResults.data.projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate("/app/projects");
                      }}
                      className="flex w-full items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 text-left hover:bg-[#EEF2FF]"
                    >
                      <span className="font-medium text-[#111827]">Project: {p.name}</span>
                      <span className="text-slate-500">{p.status}</span>
                    </button>
                  ))}
                  {searchResults.data.tasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate("/app/projects");
                      }}
                      className="flex w-full items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 text-left hover:bg-[#EEF2FF]"
                    >
                      <span className="font-medium text-[#111827]">Task: {t.title}</span>
                      <span className="text-slate-500">{t.status}</span>
                    </button>
                  ))}
                  {searchResults.data.documents.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate("/app/documents");
                      }}
                      className="flex w-full items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 text-left hover:bg-[#EEF2FF]"
                    >
                      <span className="font-medium text-[#111827]">Document: {d.title}</span>
                      <span className="text-[#10B981]">{d.status}</span>
                    </button>
                  ))}
                  {searchResults.data.members.map((m, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2"
                    >
                      <span className="text-[#111827]">
                        {m.user.name} ({m.user.email})
                      </span>
                      <span className="font-medium text-[#6366F1]">{m.role}</span>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
