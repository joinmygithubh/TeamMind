import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { useAuthStore } from "../store/useAuthStore";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

export function useWorkspaceSocket() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeOrgId = useAuthStore((s) => s.activeOrgId);
  const setPresenceUsers = useAuthStore((s) => s.setPresenceUsers);
  const setTypingUser = useAuthStore((s) => s.setTypingUser);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!accessToken) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    const socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      withCredentials: true,
    });
    socketRef.current = socket;

    socket.on("presence:update", (users: Array<{ userId: string; name: string }>) => {
      setPresenceUsers(users);
    });

    socket.on("typing:update", (payload: { channelId: string; name: string; typing: boolean }) => {
      setTypingUser(payload.channelId, payload.name, payload.typing);
    });

    socket.on("task:updated", () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    });

    socket.on("task:comment", () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    });

    socket.on("project:updated", () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    });

    socket.on("discussion:message", () => {
      queryClient.invalidateQueries({ queryKey: ["discussions"] });
    });

    socket.on("document:status", () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    });

    socket.on("notification:new", () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken, queryClient, setPresenceUsers, setTypingUser]);

  useEffect(() => {
    if (socketRef.current && activeOrgId) {
      socketRef.current.emit("org:join", activeOrgId);
    }
  }, [activeOrgId]);

  return socketRef;
}
