import { create } from "zustand";
import type { User } from "../types";

interface PresenceUser {
  userId: string;
  name: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  activeOrgId: string | null;
  authBootstrapped: boolean;
  presenceUsers: PresenceUser[];
  typingUsers: Record<string, string[]>;
  setSession: (user: User, accessToken: string) => void;
  setUser: (user: User) => void;
  setActiveOrgId: (orgId: string | null) => void;
  setAuthBootstrapped: (value: boolean) => void;
  setPresenceUsers: (users: PresenceUser[]) => void;
  setTypingUser: (channelId: string, name: string, typing: boolean) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  activeOrgId: null,
  authBootstrapped: false,
  presenceUsers: [],
  typingUsers: {},

  setSession: (user, accessToken) => set({ user, accessToken, authBootstrapped: true }),
  setUser: (user) => set({ user }),
  setActiveOrgId: (activeOrgId) => set({ activeOrgId }),
  setAuthBootstrapped: (authBootstrapped) => set({ authBootstrapped }),
  setPresenceUsers: (presenceUsers) => set({ presenceUsers }),
  setTypingUser: (channelId, name, typing) =>
    set((state) => {
      const current = state.typingUsers[channelId] ?? [];
      const next = typing
        ? Array.from(new Set([...current, name]))
        : current.filter((n) => n !== name);
      return { typingUsers: { ...state.typingUsers, [channelId]: next } };
    }),
  clearSession: () =>
    set({
      user: null,
      accessToken: null,
      activeOrgId: null,
      authBootstrapped: true,
      presenceUsers: [],
      typingUsers: {},
    }),
}));
