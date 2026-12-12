import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { requireOrgMember, requirePermission } from "../../middleware/rbac.js";
import { validateRequest } from "../../middleware/validate.js";
import { emitToOrg } from "../../sockets/socketServer.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { NotFoundError } from "../../utils/errors.js";
import { createNotification } from "../notifications/notification.service.js";
import { Project } from "../projects/project.model.js";
import { Comment } from "./comment.model.js";
import { TASK_PRIORITIES, TASK_STATUSES, Task } from "./task.model.js";

const router = Router();
router.use(authenticate, requireOrgMember);

const createTaskSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(2).max(220),
  description: z.string().max(4000).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assigneeIds: z.array(z.string()).optional(),
  dueDate: z.string().datetime().optional(),
  labels: z.array(z.string()).optional(),
  aiGenerated: z.boolean().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(2).max(220).optional(),
  description: z.string().max(4000).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assigneeIds: z.array(z.string()).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  labels: z.array(z.string()).optional(),
  position: z.number().optional(),
});

const addCommentSchema = z.object({
  body: z.string().min(1).max(2000),
  mentionUserIds: z.array(z.string()).optional(),
});

router.get("/", requirePermission("task:read"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { organizationId: req.organizationId! };
    if (typeof req.query.projectId === "string" && req.query.projectId) {
      filter.projectId = req.query.projectId;
    }
    if (typeof req.query.status === "string" && req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.mine === "true") {
      filter.assigneeIds = req.user!.id;
    }

    const tasks = await Task.find(filter)
      .populate("projectId", "name status")
      .populate("assigneeIds", "name email avatarUrl")
      .populate("createdById", "name email")
      .sort({ position: 1, createdAt: -1 })
      .lean();

    const taskIds = tasks.map((t) => t._id);
    const allComments = await Comment.find({
      organizationId: req.organizationId!,
      targetType: "TASK",
      targetId: { $in: taskIds },
    })
      .populate("authorId", "name email avatarUrl")
      .sort({ createdAt: 1 })
      .lean();

    const commentMap = new Map<string, typeof allComments>();
    for (const c of allComments) {
      const k = c.targetId.toString();
      if (!commentMap.has(k)) commentMap.set(k, []);
      commentMap.get(k)!.push(c);
    }

    sendSuccess(
      res,
      tasks.map((t) => ({
        ...t,
        id: t._id.toString(),
        comments: commentMap.get(t._id.toString()) ?? t.comments ?? [],
      }))
    );
  } catch (err) {
    next(err);
  }
});

router.post(
  "/",
  requirePermission("task:create"),
  validateRequest({ body: createTaskSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const project = await Project.findOne({
        _id: req.body.projectId,
        organizationId: req.organizationId!,
      }).lean();
      if (!project) throw new NotFoundError("Project not found in organization");

      const task = await Task.create({
        organizationId: req.organizationId!,
        projectId: project._id,
        title: req.body.title,
        description: req.body.description ?? "",
        status: req.body.status ?? "TODO",
        priority: req.body.priority ?? "MEDIUM",
        assigneeIds: req.body.assigneeIds ?? [],
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
        labels: req.body.labels ?? [],
        aiGenerated: Boolean(req.body.aiGenerated),
        createdById: req.user!.id,
        history: [
          {
            actorId: req.user!.id as unknown as never,
            action: "TASK_CREATED",
            createdAt: new Date(),
          },
        ],
      });

      for (const assigneeId of req.body.assigneeIds ?? []) {
        if (assigneeId !== req.user!.id) {
          await createNotification({
            organizationId: req.organizationId!,
            userId: assigneeId,
            type: "TASK_ASSIGNED",
            title: "New task assigned",
            body: `You were assigned "${task.title}" in ${project.name}.`,
            link: `/projects/${project._id.toString()}`,
            sendEmail: true,
          });
        }
      }

      emitToOrg(req.organizationId!, "task:updated", {
        action: "created",
        taskId: task._id.toString(),
        projectId: project._id.toString(),
      });

      sendSuccess(res, { ...task.toObject(), id: task._id.toString() }, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/:taskId",
  requirePermission("task:update"),
  validateRequest({ body: updateTaskSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const task = await Task.findOne({
        _id: req.params.taskId,
        organizationId: req.organizationId!,
      });
      if (!task) throw new NotFoundError("Task not found");

      const prevStatus = task.status;
      const prevAssignees = task.assigneeIds.map((a) => a.toString());

      if (req.body.title) task.title = req.body.title;
      if (req.body.description !== undefined) task.description = req.body.description;
      if (req.body.status && req.body.status !== task.status) {
        task.history.push({
          actorId: req.user!.id as unknown as never,
          action: "STATUS_CHANGED",
          field: "status",
          oldValue: task.status,
          newValue: req.body.status,
          createdAt: new Date(),
        });
        task.status = req.body.status;
      }
      if (req.body.priority && req.body.priority !== task.priority) {
        task.history.push({
          actorId: req.user!.id as unknown as never,
          action: "PRIORITY_CHANGED",
          field: "priority",
          oldValue: task.priority,
          newValue: req.body.priority,
          createdAt: new Date(),
        });
        task.priority = req.body.priority;
      }
      if (req.body.assigneeIds) task.assigneeIds = req.body.assigneeIds;
      if (req.body.dueDate !== undefined) {
        task.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : undefined;
      }
      if (req.body.labels) task.labels = req.body.labels;
      if (req.body.position !== undefined) task.position = req.body.position;

      await task.save();

      if (req.body.status && req.body.status !== prevStatus) {
        for (const uid of task.assigneeIds.map((a) => a.toString())) {
          if (uid !== req.user!.id) {
            await createNotification({
              organizationId: req.organizationId!,
              userId: uid,
              type: "TASK_STATUS_UPDATED",
              title: "Task status updated",
              body: `"${task.title}" moved to ${task.status}.`,
              link: `/projects/${task.projectId.toString()}`,
            });
          }
        }
      }

      if (req.body.assigneeIds) {
        for (const uid of req.body.assigneeIds as string[]) {
          if (!prevAssignees.includes(uid) && uid !== req.user!.id) {
            await createNotification({
              organizationId: req.organizationId!,
              userId: uid,
              type: "TASK_ASSIGNED",
              title: "Task assigned to you",
              body: `You were assigned "${task.title}".`,
              link: `/projects/${task.projectId.toString()}`,
              sendEmail: true,
            });
          }
        }
      }

      emitToOrg(req.organizationId!, "task:updated", {
        action: "updated",
        taskId: task._id.toString(),
        projectId: task.projectId.toString(),
        status: task.status,
      });

      sendSuccess(res, { ...task.toObject(), id: task._id.toString() });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/:taskId/comments",
  requirePermission("task:update"),
  validateRequest({ body: addCommentSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const task = await Task.findOne({
        _id: req.params.taskId,
        organizationId: req.organizationId!,
      });
      if (!task) throw new NotFoundError("Task not found");

      await Comment.create({
        organizationId: req.organizationId!,
        targetType: "TASK",
        targetId: task._id,
        authorId: req.user!.id,
        body: req.body.body,
        mentionUserIds: req.body.mentionUserIds ?? [],
      });

      const comments = await Comment.find({
        organizationId: req.organizationId!,
        targetType: "TASK",
        targetId: task._id,
      })
        .populate("authorId", "name email avatarUrl")
        .sort({ createdAt: 1 })
        .lean();

      for (const mentionedId of req.body.mentionUserIds ?? []) {
        if (mentionedId !== req.user!.id) {
          await createNotification({
            organizationId: req.organizationId!,
            userId: mentionedId,
            type: "USER_MENTIONED",
            title: "You were mentioned in a task",
            body: `${req.user!.name} mentioned you on "${task.title}": ${req.body.body.slice(0, 120)}`,
            link: `/projects/${task.projectId.toString()}`,
          });
        }
      }

      emitToOrg(req.organizationId!, "task:comment", {
        taskId: task._id.toString(),
        projectId: task.projectId.toString(),
      });

      sendSuccess(res, { ...task.toObject(), id: task._id.toString(), comments }, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  "/:taskId",
  requirePermission("task:delete"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await Task.findOneAndDelete({
        _id: req.params.taskId,
        organizationId: req.organizationId!,
      });
      if (!deleted) throw new NotFoundError("Task not found");

      emitToOrg(req.organizationId!, "task:updated", {
        action: "deleted",
        taskId: deleted._id.toString(),
        projectId: deleted.projectId.toString(),
      });

      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
