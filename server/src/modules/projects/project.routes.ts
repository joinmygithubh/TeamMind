import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { requireOrgMember, requirePermission } from "../../middleware/rbac.js";
import { validateRequest } from "../../middleware/validate.js";
import { emitToOrg } from "../../sockets/socketServer.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { NotFoundError, PlanLimitError } from "../../utils/errors.js";
import { ActivityLog, Organization } from "../organizations/organization.model.js";
import { PLAN_LIMITS } from "../subscriptions/subscription.constants.js";
import { Task } from "../tasks/task.model.js";
import { PROJECT_PRIORITIES, PROJECT_STATUSES, Project } from "./project.model.js";

const router = Router();
router.use(authenticate, requireOrgMember);

const createProjectSchema = z.object({
  name: z.string().min(2).max(140),
  description: z.string().max(2000).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  priority: z.enum(PROJECT_PRIORITIES).optional(),
  managerId: z.string().optional(),
  memberIds: z.array(z.string()).optional(),
  deadline: z.string().datetime().optional(),
});

const updateProjectSchema = createProjectSchema.partial().extend({
  progress: z.number().min(0).max(100).optional(),
});

router.get("/", requirePermission("project:read"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeArchived = req.query.includeArchived === "true";
    const filter: Record<string, unknown> = { organizationId: req.organizationId! };
    if (!includeArchived) {
      filter.status = { $ne: "ARCHIVED" };
    }

    const projects = await Project.find(filter)
      .populate("managerId", "name email avatarUrl")
      .populate("memberIds", "name email avatarUrl")
      .sort({ updatedAt: -1 })
      .lean();

    const taskStats = await Task.aggregate([
      { $match: { organizationId: projects[0]?.organizationId ?? undefined } },
      {
        $group: {
          _id: "$projectId",
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
        },
      },
    ]);

    const statMap = new Map(taskStats.map((s) => [s._id.toString(), s]));
    const enriched = projects.map((p) => {
      const st = statMap.get(p._id.toString());
      return {
        ...p,
        id: p._id.toString(),
        taskCount: st?.total ?? 0,
        completedTaskCount: st?.completed ?? 0,
      };
    });

    sendSuccess(res, enriched);
  } catch (err) {
    next(err);
  }
});

router.post(
  "/",
  requirePermission("project:create"),
  validateRequest({ body: createProjectSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const org = await Organization.findById(req.organizationId!).lean();
      if (!org) throw new NotFoundError("Organization not found");

      const activeCount = await Project.countDocuments({
        organizationId: req.organizationId!,
        status: { $ne: "ARCHIVED" },
      });
      const limit = PLAN_LIMITS[org.plan].maxProjects;
      if (activeCount >= limit) {
        throw new PlanLimitError(
          `Your ${org.plan} plan allows up to ${limit} active projects. Upgrade in Billing to add more.`
        );
      }

      const project = await Project.create({
        organizationId: req.organizationId!,
        name: req.body.name,
        description: req.body.description ?? "",
        status: req.body.status ?? "ACTIVE",
        priority: req.body.priority ?? "MEDIUM",
        managerId: req.body.managerId ?? req.user!.id,
        memberIds: req.body.memberIds ?? [req.user!.id],
        deadline: req.body.deadline ? new Date(req.body.deadline) : undefined,
        createdById: req.user!.id,
      });

      await ActivityLog.create({
        organizationId: req.organizationId!,
        actorId: req.user!.id,
        action: "PROJECT_CREATED",
        targetType: "Project",
        targetId: project._id.toString(),
        metadata: { name: project.name },
      });

      emitToOrg(req.organizationId!, "project:updated", {
        action: "created",
        projectId: project._id.toString(),
        name: project.name,
      });

      sendSuccess(res, { ...project.toObject(), id: project._id.toString() }, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.get("/:projectId", requirePermission("project:read"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await Project.findOne({
      _id: req.params.projectId,
      organizationId: req.organizationId!,
    })
      .populate("managerId", "name email avatarUrl")
      .populate("memberIds", "name email avatarUrl")
      .lean();

    if (!project) throw new NotFoundError("Project not found");

    const activity = await ActivityLog.find({
      organizationId: req.organizationId!,
      targetId: project._id.toString(),
    })
      .populate("actorId", "name email")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    sendSuccess(res, { ...project, id: project._id.toString(), activity });
  } catch (err) {
    next(err);
  }
});

router.patch(
  "/:projectId",
  requirePermission("project:update"),
  validateRequest({ body: updateProjectSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const project = await Project.findOne({
        _id: req.params.projectId,
        organizationId: req.organizationId!,
      });
      if (!project) throw new NotFoundError("Project not found");

      Object.assign(project, {
        ...(req.body.name ? { name: req.body.name } : {}),
        ...(req.body.description !== undefined ? { description: req.body.description } : {}),
        ...(req.body.status ? { status: req.body.status } : {}),
        ...(req.body.priority ? { priority: req.body.priority } : {}),
        ...(req.body.managerId ? { managerId: req.body.managerId } : {}),
        ...(req.body.memberIds ? { memberIds: req.body.memberIds } : {}),
        ...(req.body.progress !== undefined ? { progress: req.body.progress } : {}),
        ...(req.body.deadline ? { deadline: new Date(req.body.deadline) } : {}),
      });
      if (req.body.status === "ARCHIVED") {
        project.archivedAt = new Date();
      }
      await project.save();

      await ActivityLog.create({
        organizationId: req.organizationId!,
        actorId: req.user!.id,
        action: "PROJECT_UPDATED",
        targetType: "Project",
        targetId: project._id.toString(),
        metadata: { status: project.status },
      });

      emitToOrg(req.organizationId!, "project:updated", {
        action: "updated",
        projectId: project._id.toString(),
      });

      sendSuccess(res, { ...project.toObject(), id: project._id.toString() });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  "/:projectId",
  requirePermission("project:delete"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const project = await Project.findOneAndDelete({
        _id: req.params.projectId,
        organizationId: req.organizationId!,
      });
      if (!project) throw new NotFoundError("Project not found");

      await Task.deleteMany({ organizationId: req.organizationId!, projectId: project._id });
      await ActivityLog.create({
        organizationId: req.organizationId!,
        actorId: req.user!.id,
        action: "PROJECT_DELETED",
        targetType: "Project",
        targetId: project._id.toString(),
      });

      emitToOrg(req.organizationId!, "project:updated", {
        action: "deleted",
        projectId: project._id.toString(),
      });

      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
