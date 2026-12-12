import { withTransaction } from "../../config/db.js";
import { env } from "../../config/env.js";
import { emailProvider } from "../../integrations/email/emailProvider.js";
import { generateRandomToken, sha256 } from "../../utils/crypto.js";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "../../utils/errors.js";
import { createNotification } from "../notifications/notification.service.js";
import { Subscription } from "../subscriptions/subscription.model.js";
import { User } from "../users/user.model.js";
import {
  ActivityLog,
  Invitation,
  Organization,
  OrganizationMember,
} from "./organization.model.js";
import { getPermissionsForRole, type OrgRole } from "./organization.types.js";

export async function listUserOrganizations(userId: string) {
  const memberships = await OrganizationMember.find({ userId })
    .populate("organizationId")
    .sort({ createdAt: 1 })
    .lean();

  const orgIds = memberships.map((m) => m.organizationId?._id).filter(Boolean);
  const subs = await Subscription.find({ organizationId: { $in: orgIds } }).lean();
  const subMap = new Map(subs.map((s) => [s.organizationId.toString(), s]));

  return memberships
    .filter((m) => m.organizationId)
    .map((m) => {
      const org = m.organizationId as unknown as {
        _id: { toString(): string };
        name: string;
        slug: string;
        description: string;
        plan: string;
        settings: Record<string, unknown>;
      };
      const sub = subMap.get(org._id.toString());
      return {
        id: org._id.toString(),
        name: org.name,
        slug: org.slug,
        description: org.description,
        plan: sub?.plan ?? org.plan,
        subscriptionStatus: sub?.status ?? "ACTIVE",
        aiRequestsThisMonth: sub?.aiRequestsThisMonth ?? 0,
        storageUsedBytes: sub?.storageUsedBytes ?? 0,
        settings: org.settings,
        role: m.role,
        permissions: getPermissionsForRole(m.role),
      };
    });
}

export async function createOrganization(
  userId: string,
  input: { name: string; description?: string; slug?: string }
) {
  const slugBase =
    input.slug ||
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const slug = `${slugBase || "org"}-${generateRandomToken(2)}`;

  const existing = await Organization.findOne({ slug });
  if (existing) throw new ConflictError("Organization slug already exists");

  return withTransaction(async (session) => {
    const [org] = await Organization.create(
      [
        {
          name: input.name.trim(),
          slug,
          description: input.description?.trim() ?? "",
          ownerId: userId,
        },
      ],
      session ? { session } : undefined
    );

    await OrganizationMember.create(
      [{ organizationId: org._id, userId, role: "ORG_OWNER" }],
      session ? { session } : undefined
    );

    await Subscription.create(
      [{ organizationId: org._id, plan: "FREE", status: "ACTIVE" }],
      session ? { session } : undefined
    );

    await ActivityLog.create(
      [
        {
          organizationId: org._id,
          actorId: userId,
          action: "ORGANIZATION_CREATED",
          targetType: "Organization",
          targetId: org._id.toString(),
        },
      ],
      session ? { session } : undefined
    );

    return {
      id: org._id.toString(),
      name: org.name,
      slug: org.slug,
      description: org.description,
      plan: org.plan,
      role: "ORG_OWNER" as OrgRole,
      permissions: getPermissionsForRole("ORG_OWNER"),
    };
  });
}

export async function updateOrganizationSettings(
  organizationId: string,
  actorId: string,
  input: {
    name?: string;
    description?: string;
    settings?: { allowMemberInvites?: boolean; defaultProjectVisibility?: "ORG" | "PRIVATE" };
  }
) {
  const org = await Organization.findById(organizationId);
  if (!org) throw new NotFoundError("Organization not found");

  if (input.name) org.name = input.name.trim();
  if (input.description !== undefined) org.description = input.description.trim();
  if (input.settings) {
    org.settings = { ...org.settings, ...input.settings };
  }
  await org.save();

  await ActivityLog.create({
    organizationId,
    actorId,
    action: "ORGANIZATION_SETTINGS_UPDATED",
    targetType: "Organization",
    targetId: organizationId,
  });

  return org;
}

export async function listMembers(organizationId: string) {
  const memberships = await OrganizationMember.find({ organizationId })
    .populate("userId", "name email avatarUrl emailVerified")
    .sort({ createdAt: 1 })
    .lean();

  return memberships.map((m) => {
    const u = m.userId as unknown as {
      _id: { toString(): string };
      name: string;
      email: string;
      avatarUrl?: string;
      emailVerified: boolean;
    };
    return {
      id: m._id.toString(),
      role: m.role,
      joinedAt: m.createdAt,
      user: {
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        avatarUrl: u.avatarUrl,
        emailVerified: u.emailVerified,
      },
    };
  });
}

export async function inviteMember(
  organizationId: string,
  actorId: string,
  input: { email: string; role: OrgRole }
) {
  if (input.role === "SUPER_ADMIN") {
    throw new ForbiddenError("Cannot assign SUPER_ADMIN via organization invitation");
  }

  const org = await Organization.findById(organizationId).lean();
  if (!org) throw new NotFoundError("Organization not found");

  const email = input.email.toLowerCase();
  const existingUser = await User.findOne({ email }).lean();
  if (existingUser) {
    const existingMember = await OrganizationMember.findOne({
      organizationId,
      userId: existingUser._id,
    }).lean();
    if (existingMember) {
      throw new ConflictError("User is already a member of this organization");
    }
  }

  const rawToken = generateRandomToken(24);
  const invitation = await Invitation.create({
    organizationId,
    email,
    role: input.role,
    tokenHash: sha256(rawToken),
    invitedById: actorId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  await ActivityLog.create({
    organizationId,
    actorId,
    action: "MEMBER_INVITED",
    targetType: "Invitation",
    targetId: invitation._id.toString(),
    metadata: { email, role: input.role },
  });

  await emailProvider.sendEmail({
    to: email,
    subject: `Invitation to join ${org.name} on TeamMind`,
    html: `<p>You were invited to join <strong>${org.name}</strong> as <strong>${input.role}</strong>.</p><p>Invitation token: <code>${rawToken}</code></p>`,
  });

  if (existingUser) {
    await createNotification({
      organizationId,
      userId: existingUser._id.toString(),
      type: "INVITATION_RECEIVED",
      title: `Invited to ${org.name}`,
      body: `You have been invited as ${input.role}.`,
      link: "/team",
      metadata: { invitationId: invitation._id.toString() },
    });
  }

  return {
    id: invitation._id.toString(),
    email: invitation.email,
    role: invitation.role,
    status: invitation.status,
    expiresAt: invitation.expiresAt,
    token: env.NODE_ENV === "test" ? rawToken : undefined,
  };
}

export async function listPendingInvitationsForUser(email: string) {
  return Invitation.find({
    email: email.toLowerCase(),
    status: "PENDING",
    expiresAt: { $gt: new Date() },
  })
    .populate("organizationId", "name slug")
    .sort({ createdAt: -1 })
    .lean();
}

export async function listOrgInvitations(organizationId: string) {
  return Invitation.find({ organizationId, status: "PENDING" })
    .select("email role status expiresAt createdAt")
    .sort({ createdAt: -1 })
    .lean();
}

export async function respondToInvitation(params: {
  userId: string;
  userEmail: string;
  invitationId?: string;
  token?: string;
  action: "ACCEPT" | "REJECT";
}) {
  const query = params.token
    ? { tokenHash: sha256(params.token), status: "PENDING" }
    : { _id: params.invitationId, email: params.userEmail.toLowerCase(), status: "PENDING" };

  const invitation = await Invitation.findOne(query);
  if (!invitation || invitation.expiresAt <= new Date()) {
    throw new NotFoundError("Valid pending invitation not found");
  }
  if (invitation.email !== params.userEmail.toLowerCase()) {
    throw new ForbiddenError("Invitation belongs to a different email address");
  }

  if (params.action === "REJECT") {
    invitation.status = "REJECTED";
    await invitation.save();
    return { status: "REJECTED" };
  }

  await withTransaction(async (session) => {
    invitation.status = "ACCEPTED";
    await invitation.save(session ? { session } : undefined);

    await OrganizationMember.findOneAndUpdate(
      { organizationId: invitation.organizationId, userId: params.userId },
      { $setOnInsert: { role: invitation.role } },
      { upsert: true, ...(session ? { session } : {}) }
    );

    await ActivityLog.create(
      [
        {
          organizationId: invitation.organizationId,
          actorId: params.userId,
          action: "INVITATION_ACCEPTED",
          targetType: "Invitation",
          targetId: invitation._id.toString(),
        },
      ],
      session ? { session } : undefined
    );
  });

  await createNotification({
    organizationId: invitation.organizationId.toString(),
    userId: invitation.invitedById.toString(),
    type: "INVITATION_ACCEPTED",
    title: "Invitation accepted",
    body: `${params.userEmail} joined the workspace as ${invitation.role}.`,
    link: "/team",
  });

  return { status: "ACCEPTED", organizationId: invitation.organizationId.toString() };
}

export async function updateMemberRole(
  organizationId: string,
  actorId: string,
  membershipId: string,
  role: OrgRole
) {
  if (role === "SUPER_ADMIN") {
    throw new ForbiddenError("Cannot elevate to SUPER_ADMIN");
  }
  const membership = await OrganizationMember.findOne({ _id: membershipId, organizationId });
  if (!membership) throw new NotFoundError("Member not found in this organization");
  if (membership.role === "ORG_OWNER") {
    throw new ValidationError("Cannot change organization owner role directly");
  }

  membership.role = role;
  await membership.save();

  await ActivityLog.create({
    organizationId,
    actorId,
    action: "MEMBER_ROLE_UPDATED",
    targetType: "OrganizationMember",
    targetId: membershipId,
    metadata: { role },
  });

  return membership;
}

export async function removeMember(organizationId: string, actorId: string, membershipId: string) {
  const membership = await OrganizationMember.findOne({ _id: membershipId, organizationId });
  if (!membership) throw new NotFoundError("Member not found in this organization");
  if (membership.role === "ORG_OWNER") {
    throw new ValidationError("Cannot remove the organization owner");
  }
  await membership.deleteOne();

  await ActivityLog.create({
    organizationId,
    actorId,
    action: "MEMBER_REMOVED",
    targetType: "OrganizationMember",
    targetId: membershipId,
  });

  return { removed: true };
}

export async function listAuditLogs(organizationId: string) {
  return ActivityLog.find({ organizationId })
    .populate("actorId", "name email")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
}
