import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { OrganizationMember } from "../modules/organizations/organization.model.js";
import {
  hasMinimumRole,
  hasRolePermission,
  type OrgRole,
  type Permission,
} from "../modules/organizations/organization.types.js";
import { ForbiddenError, UnauthorizedError, ValidationError } from "../utils/errors.js";

export function resolveOrganizationId(req: Request): string | null {
  const headerOrg = req.headers["x-organization-id"];
  const paramOrg = req.params.organizationId ?? req.params.orgId;
  const queryOrg = typeof req.query.organizationId === "string" ? req.query.organizationId : undefined;
  const bodyOrg =
    req.body && typeof req.body === "object" && typeof (req.body as Record<string, unknown>).organizationId === "string"
      ? ((req.body as Record<string, unknown>).organizationId as string)
      : undefined;

  return (
    (typeof paramOrg === "string" && paramOrg) ||
    (typeof headerOrg === "string" && headerOrg) ||
    queryOrg ||
    bodyOrg ||
    null
  );
}

export async function requireOrgMember(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError("Authentication required");
    }

    const organizationId = resolveOrganizationId(req);
    if (!organizationId || !mongoose.isValidObjectId(organizationId)) {
      throw new ValidationError("Valid x-organization-id or organizationId is required");
    }

    if (req.user.isSuperAdmin) {
      req.organizationId = organizationId;
      req.orgRole = "SUPER_ADMIN";
      next();
      return;
    }

    const membership = await OrganizationMember.findOne({
      organizationId,
      userId: req.user.id,
    }).lean();

    if (!membership) {
      throw new ForbiddenError("You do not belong to this organization");
    }

    req.organizationId = organizationId;
    req.orgRole = membership.role;
    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !req.orgRole) {
      next(new ForbiddenError("Organization context required"));
      return;
    }
    if (!hasRolePermission(req.orgRole, permission)) {
      next(new ForbiddenError(`Role ${req.orgRole} lacks permission '${permission}'`));
      return;
    }
    next();
  };
}

export function requireMinimumRole(minRole: OrgRole) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !req.orgRole) {
      next(new ForbiddenError("Organization context required"));
      return;
    }
    if (!hasMinimumRole(req.orgRole, minRole)) {
      next(new ForbiddenError(`Requires at least role ${minRole}`));
      return;
    }
    next();
  };
}
