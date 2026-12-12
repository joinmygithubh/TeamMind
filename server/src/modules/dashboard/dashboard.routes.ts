import { Router, type NextFunction, type Request, type Response } from "express";
import mongoose from "mongoose";
import { authenticate } from "../../middleware/auth.js";
import { requireOrgMember, requirePermission } from "../../middleware/rbac.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { DocumentModel } from "../documents/document.model.js";
import { ActivityLog, OrganizationMember } from "../organizations/organization.model.js";
import { Project } from "../projects/project.model.js";
import { Task } from "../tasks/task.model.js";

const router = Router();
router.use(authenticate, requireOrgMember);

router.get("/", requirePermission("org:read"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgObjectId = new mongoose.Types.ObjectId(req.organizationId!);
    const projectId = typeof req.query.projectId === "string" && req.query.projectId ? req.query.projectId : null;
    const days = Number(req.query.days) || 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const now = new Date();
    const upcomingEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const taskMatch: Record<string, unknown> = {
      organizationId: orgObjectId,
      createdAt: { $gte: since },
      ...(projectId ? { projectId: new mongoose.Types.ObjectId(projectId) } : {}),
    };

    const [
      projectCounts,
      taskStatusCounts,
      taskPriorityCounts,
      overdueTasks,
      upcomingDeadlines,
      teamMembersCount,
      recentActivity,
      recentDocuments,
    ] = await Promise.all([
      Project.aggregate([
        { $match: { organizationId: orgObjectId } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: taskMatch },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: taskMatch },
        { $group: { _id: "$priority", count: { $sum: 1 } } },
      ]),
      Task.find({
        organizationId: orgObjectId,
        status: { $ne: "COMPLETED" },
        dueDate: { $lt: now },
        ...(projectId ? { projectId } : {}),
      })
        .populate("projectId", "name")
        .populate("assigneeIds", "name")
        .sort({ dueDate: 1 })
        .limit(8)
        .lean(),
      Task.find({
        organizationId: orgObjectId,
        status: { $ne: "COMPLETED" },
        dueDate: { $gte: now, $lte: upcomingEnd },
        ...(projectId ? { projectId } : {}),
      })
        .populate("projectId", "name")
        .populate("assigneeIds", "name")
        .sort({ dueDate: 1 })
        .limit(8)
        .lean(),
      OrganizationMember.countDocuments({ organizationId: orgObjectId }),
      ActivityLog.find({ organizationId: orgObjectId })
        .populate("actorId", "name email")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      DocumentModel.find({
        organizationId: orgObjectId,
        ...(projectId ? { projectId } : {}),
      })
        .select("title fileName mimeType status chunkCount createdAt")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    const projectMap: Record<string, number> = Object.fromEntries(
      projectCounts.map((p) => [String(p._id), Number(p.count)])
    );
    const taskStatusMap: Record<string, number> = Object.fromEntries(
      taskStatusCounts.map((t) => [String(t._id), Number(t.count)])
    );
    const totalProjects = Object.values(projectMap).reduce((a, b) => a + b, 0);
    const activeProjects = (projectMap.ACTIVE ?? 0) + (projectMap.PLANNING ?? 0);
    const completedProjects = projectMap.COMPLETED ?? 0;

    const pendingTasks =
      (taskStatusMap.BACKLOG ?? 0) +
      (taskStatusMap.TODO ?? 0) +
      (taskStatusMap.IN_PROGRESS ?? 0) +
      (taskStatusMap.IN_REVIEW ?? 0);

    const insights: string[] = [];
    if (overdueTasks.length > 0) {
      insights.push(
        `${overdueTasks.length} overdue task(s) need attention, led by "${overdueTasks[0].title}".`
      );
    } else {
      insights.push("All scheduled tasks are currently on track with zero overdue deadlines.");
    }
    if (recentDocuments.some((d) => d.status === "INDEXED")) {
      const indexedCount = recentDocuments.filter((d) => d.status === "INDEXED").length;
      insights.push(`${indexedCount} recent workspace document(s) are indexed and searchable via the AI Assistant.`);
    }
    if (upcomingDeadlines.length > 0) {
      insights.push(`${upcomingDeadlines.length} task deadline(s) are due within the next 14 days.`);
    }

    sendSuccess(res, {
      kpis: {
        totalProjects,
        activeProjects,
        completedProjects,
        pendingTasks,
        overdueTasksCount: overdueTasks.length,
        teamMembersCount,
      },
      charts: {
        tasksByStatus: taskStatusCounts.map((s) => ({ status: s._id, count: s.count })),
        tasksByPriority: taskPriorityCounts.map((p) => ({ priority: p._id, count: p.count })),
      },
      overdueTasks,
      upcomingDeadlines,
      recentActivity,
      recentDocuments,
      aiInsights: insights,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
