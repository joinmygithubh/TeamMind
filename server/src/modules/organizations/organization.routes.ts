import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { requireOrgMember, requirePermission } from "../../middleware/rbac.js";
import { validateRequest } from "../../middleware/validate.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as orgService from "./organization.service.js";
import { ORG_ROLES } from "./organization.types.js";

const router = Router();
router.use(authenticate);

const createOrgSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/).optional(),
});

const updateSettingsSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  settings: z
    .object({
      allowMemberInvites: z.boolean().optional(),
      defaultProjectVisibility: z.enum(["ORG", "PRIVATE"]).optional(),
    })
    .optional(),
});

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(ORG_ROLES).default("TEAM_MEMBER"),
});

const respondInviteSchema = z.object({
  invitationId: z.string().optional(),
  token: z.string().optional(),
  action: z.enum(["ACCEPT", "REJECT"]),
});

const updateRoleSchema = z.object({
  role: z.enum(ORG_ROLES),
});

router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgs = await orgService.listUserOrganizations(req.user!.id);
    sendSuccess(res, orgs);
  } catch (err) {
    next(err);
  }
});

router.post("/", validateRequest({ body: createOrgSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const org = await orgService.createOrganization(req.user!.id, req.body);
    sendSuccess(res, org, 201);
  } catch (err) {
    next(err);
  }
});

router.get("/invitations/me", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invites = await orgService.listPendingInvitationsForUser(req.user!.email);
    sendSuccess(res, invites);
  } catch (err) {
    next(err);
  }
});

router.post("/invitations/respond", validateRequest({ body: respondInviteSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await orgService.respondToInvitation({
      userId: req.user!.id,
      userEmail: req.user!.email,
      ...req.body,
    });
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});

router.patch(
  "/settings",
  requireOrgMember,
  requirePermission("org:settings"),
  validateRequest({ body: updateSettingsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await orgService.updateOrganizationSettings(
        req.organizationId!,
        req.user!.id,
        req.body
      );
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/members",
  requireOrgMember,
  requirePermission("org:read"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const members = await orgService.listMembers(req.organizationId!);
      sendSuccess(res, members);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/invitations",
  requireOrgMember,
  requirePermission("member:invite"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invitations = await orgService.listOrgInvitations(req.organizationId!);
      sendSuccess(res, invitations);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/invitations",
  requireOrgMember,
  requirePermission("member:invite"),
  validateRequest({ body: inviteSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invite = await orgService.inviteMember(req.organizationId!, req.user!.id, req.body);
      sendSuccess(res, invite, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/members/:membershipId",
  requireOrgMember,
  requirePermission("member:manage"),
  validateRequest({ body: updateRoleSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await orgService.updateMemberRole(
        req.organizationId!,
        req.user!.id,
        req.params.membershipId,
        req.body.role
      );
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  "/members/:membershipId",
  requireOrgMember,
  requirePermission("member:manage"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const removed = await orgService.removeMember(
        req.organizationId!,
        req.user!.id,
        req.params.membershipId
      );
      sendSuccess(res, removed);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/activity",
  requireOrgMember,
  requirePermission("org:read"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const logs = await orgService.listAuditLogs(req.organizationId!);
      sendSuccess(res, logs);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
