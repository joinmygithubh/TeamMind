import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { llmProvider } from "../../integrations/ai/llmProvider.js";
import { authenticate } from "../../middleware/auth.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { requireOrgMember, requirePermission } from "../../middleware/rbac.js";
import { validateRequest } from "../../middleware/validate.js";
import { emitToOrg } from "../../sockets/socketServer.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { NotFoundError } from "../../utils/errors.js";
import { Message } from "../discussions/message.model.js";
import { Project } from "../projects/project.model.js";
import { TASK_PRIORITIES, Task } from "../tasks/task.model.js";
import { Conversation } from "./ai.model.js";
import * as ragService from "./rag.service.js";

const router = Router();
router.use(authenticate, requireOrgMember);

const aiRateLimit = rateLimit({
  namespace: "ai-assistant",
  maxRequests: 30,
  windowSeconds: 60,
  keyBy: (req) => req.organizationId ?? req.user?.id ?? "anon",
});

const chatSchema = z.object({
  query: z.string().min(1).max(2500),
  conversationId: z.string().optional(),
  projectId: z.string().optional(),
  documentIds: z.array(z.string()).optional(),
});

const summarizeDocSchema = z.object({
  documentId: z.string().min(1),
});

const summarizeDiscussionSchema = z.object({
  projectId: z.string().optional(),
  channel: z.string().optional(),
});

const suggestTasksSchema = z.object({
  sourceText: z.string().max(30_000).optional(),
  documentId: z.string().optional(),
});

const confirmTasksSchema = z.object({
  projectId: z.string().min(1),
  tasks: z
    .array(
      z.object({
        title: z.string().min(2).max(220),
        description: z.string().max(4000).default(""),
        priority: z.enum(TASK_PRIORITIES).default("MEDIUM"),
        dueDate: z.string().datetime().optional(),
      })
    )
    .min(1)
    .max(20),
});

router.get("/conversations", requirePermission("ai:chat"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const convs = await Conversation.find({
      organizationId: req.organizationId!,
      userId: req.user!.id,
    })
      .select("title projectId updatedAt createdAt")
      .sort({ updatedAt: -1 })
      .limit(25)
      .lean();

    const convIds = convs.map((c) => c._id);
    const msgs = await Message.find({
      organizationId: req.organizationId!,
      conversationId: { $in: convIds },
    })
      .sort({ createdAt: 1 })
      .lean();

    const msgMap = new Map<string, Array<{ role: string; content: string; citations?: unknown[] }>>();
    for (const m of msgs) {
      const cid = m.conversationId!.toString();
      if (!msgMap.has(cid)) msgMap.set(cid, []);
      msgMap.get(cid)!.push({
        role: m.senderType === "USER" ? "user" : "assistant",
        content: m.content,
        citations: m.citations,
      });
    }

    sendSuccess(
      res,
      convs.map((c) => ({
        ...c,
        id: c._id.toString(),
        messages: msgMap.get(c._id.toString()) ?? [],
      }))
    );
  } catch (err) {
    next(err);
  }
});

router.post(
  "/chat/stream",
  aiRateLimit,
  requirePermission("ai:chat"),
  validateRequest({ body: chatSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { query, conversationId, projectId, documentIds } = req.body;
      const { citations, messages } = await ragService.runGroundedRagPrompt({
        organizationId: req.organizationId!,
        userId: req.user!.id,
        role: req.orgRole!,
        query,
        projectId,
        documentIds,
      });

      const conversation = conversationId
        ? await Conversation.findOne({
            _id: conversationId,
            organizationId: req.organizationId!,
            userId: req.user!.id,
          })
        : await Conversation.create({
            organizationId: req.organizationId!,
            userId: req.user!.id,
            title: query.slice(0, 80),
            projectId: projectId || undefined,
            documentIds: documentIds ?? [],
          });

      if (!conversation) throw new NotFoundError("Conversation not found");

      await Message.create({
        organizationId: req.organizationId!,
        conversationId: conversation._id,
        senderType: "USER",
        authorId: req.user!.id,
        content: query,
      });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");

      const sendEvent = (payload: unknown) => {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      sendEvent({ type: "session", conversationId: conversation._id.toString() });
      sendEvent({ type: "citations", citations });

      const fullAnswer = await llmProvider.stream(messages, (token) => {
        sendEvent({ type: "token", token });
      });

      await Message.create({
        organizationId: req.organizationId!,
        conversationId: conversation._id,
        senderType: "ASSISTANT",
        content: fullAnswer,
        citations,
      });

      conversation.updatedAt = new Date();
      await conversation.save();

      sendEvent({ type: "done" });
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        next(err);
      } else {
        res.write(`data: ${JSON.stringify({ type: "error", message: "Stream aborted" })}\n\n`);
        res.end();
      }
    }
  }
);

router.post(
  "/summarize-document",
  aiRateLimit,
  requirePermission("ai:chat"),
  validateRequest({ body: summarizeDocSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await ragService.summarizeDocumentContent({
        organizationId: req.organizationId!,
        userId: req.user!.id,
        role: req.orgRole!,
        documentId: req.body.documentId,
      });
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/summarize-discussion",
  aiRateLimit,
  requirePermission("ai:chat"),
  validateRequest({ body: summarizeDiscussionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await ragService.summarizeDiscussionThread({
        organizationId: req.organizationId!,
        projectId: req.body.projectId,
        channel: req.body.channel,
      });
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/suggest-tasks",
  aiRateLimit,
  requirePermission("ai:suggest_tasks"),
  validateRequest({ body: suggestTasksSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const suggestions = await ragService.suggestStructuredTasks({
        organizationId: req.organizationId!,
        sourceText: req.body.sourceText,
        documentId: req.body.documentId,
      });
      sendSuccess(res, { suggestions });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/confirm-tasks",
  requirePermission("ai:confirm_tasks"),
  validateRequest({ body: confirmTasksSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const project = await Project.findOne({
        _id: req.body.projectId,
        organizationId: req.organizationId!,
      }).lean();
      if (!project) throw new NotFoundError("Target project not found in organization");

      const created = await Task.insertMany(
        req.body.tasks.map((t: { title: string; description: string; priority: string; dueDate?: string }) => ({
          organizationId: req.organizationId!,
          projectId: project._id,
          title: t.title,
          description: t.description,
          priority: t.priority,
          status: "TODO",
          dueDate: t.dueDate ? new Date(t.dueDate) : undefined,
          aiGenerated: true,
          createdById: req.user!.id,
          history: [
            {
              actorId: req.user!.id,
              action: "CREATED_FROM_AI_SUGGESTION",
              createdAt: new Date(),
            },
          ],
        }))
      );

      emitToOrg(req.organizationId!, "task:updated", {
        action: "ai_batch_created",
        projectId: project._id.toString(),
        count: created.length,
      });

      sendSuccess(
        res,
        created.map((t) => ({ ...t.toObject(), id: t._id.toString() })),
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

export default router;
