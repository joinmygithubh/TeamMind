import type { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { verifyAccessToken } from "../middleware/auth.js";
import { OrganizationMember } from "../modules/organizations/organization.model.js";

let io: SocketIOServer | null = null;
const orgPresence = new Map<string, Map<string, { userId: string; name: string }>>();

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token =
      (socket.handshake.auth?.token as string | undefined) ||
      socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, "");

    if (!token) {
      next(new Error("Authentication required"));
      return;
    }

    try {
      const payload = verifyAccessToken(token);
      socket.data.user = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        isSuperAdmin: payload.isSuperAdmin,
      };
      next();
    } catch {
      next(new Error("Invalid access token"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user as { id: string; name: string; isSuperAdmin: boolean };
    socket.join(`user:${user.id}`);

    socket.on("org:join", async (organizationId: string) => {
      if (!organizationId) return;
      if (!user.isSuperAdmin) {
        const membership = await OrganizationMember.findOne({
          organizationId,
          userId: user.id,
        }).lean();
        if (!membership) {
          socket.emit("error", { message: "Forbidden organization room" });
          return;
        }
      }

      socket.join(`org:${organizationId}`);
      socket.data.activeOrgId = organizationId;

      if (!orgPresence.has(organizationId)) {
        orgPresence.set(organizationId, new Map());
      }
      orgPresence.get(organizationId)!.set(user.id, { userId: user.id, name: user.name });
      io?.to(`org:${organizationId}`).emit(
        "presence:update",
        Array.from(orgPresence.get(organizationId)!.values())
      );
    });

    socket.on("project:join", async (payload: { organizationId: string; projectId: string }) => {
      if (!payload?.organizationId || !payload?.projectId) return;
      if (!user.isSuperAdmin) {
        const membership = await OrganizationMember.findOne({
          organizationId: payload.organizationId,
          userId: user.id,
        }).lean();
        if (!membership) return;
      }
      socket.join(`project:${payload.projectId}`);
    });

    socket.on("typing:start", (payload: { organizationId: string; channelId: string }) => {
      if (!payload?.organizationId) return;
      socket.to(`org:${payload.organizationId}`).emit("typing:update", {
        channelId: payload.channelId,
        userId: user.id,
        name: user.name,
        typing: true,
      });
    });

    socket.on("typing:stop", (payload: { organizationId: string; channelId: string }) => {
      if (!payload?.organizationId) return;
      socket.to(`org:${payload.organizationId}`).emit("typing:update", {
        channelId: payload.channelId,
        userId: user.id,
        name: user.name,
        typing: false,
      });
    });

    socket.on("disconnect", () => {
      const orgId = socket.data.activeOrgId as string | undefined;
      if (orgId && orgPresence.has(orgId)) {
        orgPresence.get(orgId)!.delete(user.id);
        io?.to(`org:${orgId}`).emit(
          "presence:update",
          Array.from(orgPresence.get(orgId)!.values())
        );
      }
    });
  });

  logger.info("Socket.IO server initialized");
  return io;
}

export function emitToOrg(organizationId: string, event: string, data: unknown): void {
  io?.to(`org:${organizationId}`).emit(event, data);
}

export function emitToUser(userId: string, event: string, data: unknown): void {
  io?.to(`user:${userId}`).emit(event, data);
}
