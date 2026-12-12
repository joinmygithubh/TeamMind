import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { requireOrgMember, requirePermission } from "../../middleware/rbac.js";
import { validateRequest } from "../../middleware/validate.js";
import { emitToOrg } from "../../sockets/socketServer.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { createNotification } from "../notifications/notification.service.js";
import { Discussion } from "./discussion.model.js";
import { Message } from "./message.model.js";

const router = Router();
router.use(authenticate, requireOrgMember);

const postMessageSchema = z.object({
  projectId: z.string().optional(),
  channel: z.string().min(1).max(80).default("general"),
  body: z.string().min(1).max(5000),
  mentionUserIds: z.array(z.string()).optional(),
});

router.get(
  "/",
  requirePermission("discussion:read"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filter: Record<string, unknown> = {
        organizationId: req.organizationId!,
        discussionId: { $ne: null },
      };
      if (typeof req.query.projectId === "string" && req.query.projectId) {
        filter.projectId = req.query.projectId;
      }
      if (typeof req.query.channel === "string" && req.query.channel) {
        filter.channel = req.query.channel;
      }

      const messages = await Message.find(filter)
        .populate("authorId", "name email avatarUrl")
        .populate("projectId", "name")
        .sort({ createdAt: 1 })
        .limit(150)
        .lean();

      sendSuccess(
        res,
        messages.map((m) => ({
          ...m,
          id: m._id.toString(),
          body: m.content,
        }))
      );
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/",
  requirePermission("discussion:write"),
  validateRequest({ body: postMessageSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      let discussion = await Discussion.findOne({
        organizationId: req.organizationId!,
        channel: req.body.channel,
        projectId: req.body.projectId || null,
      });

      if (!discussion) {
        discussion = await Discussion.create({
          organizationId: req.organizationId!,
          projectId: req.body.projectId || undefined,
          channel: req.body.channel,
          title: `#${req.body.channel}`,
          createdById: req.user!.id,
        });
      } else {
        discussion.lastMessageAt = new Date();
        await discussion.save();
      }

      const msg = await Message.create({
        organizationId: req.organizationId!,
        discussionId: discussion._id,
        projectId: req.body.projectId || undefined,
        channel: req.body.channel,
        senderType: "USER",
        authorId: req.user!.id,
        content: req.body.body,
        mentionUserIds: req.body.mentionUserIds ?? [],
      });

      const populated = await Message.findById(msg._id)
        .populate("authorId", "name email avatarUrl")
        .populate("projectId", "name")
        .lean();

      for (const uid of req.body.mentionUserIds ?? []) {
        if (uid !== req.user!.id) {
          await createNotification({
            organizationId: req.organizationId!,
            userId: uid,
            type: "USER_MENTIONED",
            title: "Mentioned in discussion",
            body: `${req.user!.name} mentioned you in #${req.body.channel}: ${req.body.body.slice(0, 120)}`,
            link: "/discussions",
          });
        }
      }

      const payload = { ...populated, id: msg._id.toString(), body: msg.content };
      emitToOrg(req.organizationId!, "discussion:message", payload);
      sendSuccess(res, payload, 201);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
