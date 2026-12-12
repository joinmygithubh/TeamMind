import { Router, type NextFunction, type Request, type Response } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireOrgMember, requirePermission } from "../../middleware/rbac.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { Message } from "../discussions/message.model.js";
import { DocumentModel } from "../documents/document.model.js";
import { OrganizationMember } from "../organizations/organization.model.js";
import { Project } from "../projects/project.model.js";
import { Task } from "../tasks/task.model.js";

const router = Router();
router.use(authenticate, requireOrgMember);

router.get("/", requirePermission("org:read"), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q) {
      sendSuccess(res, { projects: [], tasks: [], documents: [], discussions: [], members: [] });
      return;
    }

    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const orgId = req.organizationId!;
    const isAdmin = ["SUPER_ADMIN", "ORG_OWNER", "ORG_ADMIN"].includes(req.orgRole!);

    const [projects, tasks, docs, discussions, memberships] = await Promise.all([
      Project.find({ organizationId: orgId, $or: [{ name: regex }, { description: regex }] })
        .select("name status priority")
        .limit(8)
        .lean(),
      Task.find({ organizationId: orgId, $or: [{ title: regex }, { description: regex }] })
        .select("title status priority projectId")
        .limit(10)
        .lean(),
      DocumentModel.find({
        organizationId: orgId,
        $or: [{ title: regex }, { fileName: regex }, { extractedText: regex }],
      })
        .select("title fileName status accessLevel allowedUserIds uploadedById")
        .limit(10)
        .lean(),
      Message.find({ organizationId: orgId, discussionId: { $ne: null }, content: regex })
        .populate("authorId", "name")
        .select("content channel projectId createdAt authorId")
        .limit(8)
        .lean(),
      OrganizationMember.find({ organizationId: orgId })
        .populate("userId", "name email avatarUrl")
        .lean(),
    ]);

    const filteredDocs = docs
      .filter(
        (d) =>
          d.accessLevel !== "RESTRICTED" ||
          isAdmin ||
          d.uploadedById.toString() === req.user!.id ||
          d.allowedUserIds.some((u) => u.toString() === req.user!.id)
      )
      .map((d) => ({ id: d._id.toString(), title: d.title, fileName: d.fileName, status: d.status }));

    const members = memberships
      .filter((m) => {
        const u = m.userId as unknown as { name: string; email: string } | null;
        return u && (regex.test(u.name) || regex.test(u.email));
      })
      .slice(0, 8)
      .map((m) => ({
        role: m.role,
        user: m.userId,
      }));

    sendSuccess(res, {
      projects: projects.map((p) => ({ ...p, id: p._id.toString() })),
      tasks: tasks.map((t) => ({ ...t, id: t._id.toString() })),
      documents: filteredDocs,
      discussions: discussions.map((d) => ({ ...d, id: d._id.toString(), body: d.content })),
      members,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
