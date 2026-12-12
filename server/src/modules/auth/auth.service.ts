import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { withTransaction } from "../../config/db.js";
import { env } from "../../config/env.js";
import { emailProvider } from "../../integrations/email/emailProvider.js";
import { signAccessToken } from "../../middleware/auth.js";
import { generateRandomToken, sha256 } from "../../utils/crypto.js";
import { ConflictError, NotFoundError, UnauthorizedError, ValidationError } from "../../utils/errors.js";
import {
  ActivityLog,
  Organization,
  OrganizationMember,
} from "../organizations/organization.model.js";
import { Subscription } from "../subscriptions/subscription.model.js";
import { RefreshToken, User, type IUser } from "../users/user.model.js";

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface SessionMeta {
  userAgent: string;
  ipAddress: string;
}

function signRefreshToken(payload: { sub: string; sid: string; fam: string }): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: "7d" });
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "workspace"}-${generateRandomToken(2)}`;
}

async function issueTokenPair(user: IUser, meta: SessionMeta, existingFamilyId?: string) {
  const familyId = existingFamilyId ?? uuidv4();
  const sessionId = uuidv4();
  const rawRefresh = signRefreshToken({
    sub: user._id.toString(),
    sid: sessionId,
    fam: familyId,
  });

  const session = await RefreshToken.create({
    userId: user._id,
    familyId,
    tokenHash: sha256(rawRefresh),
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });

  const accessToken = signAccessToken({
    sub: user._id.toString(),
    email: user.email,
    name: user.name,
    isSuperAdmin: user.isSuperAdmin,
    sid: session._id.toString(),
  });

  return { accessToken, refreshToken: rawRefresh, sessionId: session._id.toString() };
}

export async function registerUser(
  input: { name: string; email: string; password: string; organizationName?: string },
  meta: SessionMeta
) {
  const email = input.email.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const rawVerifyToken = generateRandomToken(24);
  const verifyTokenHash = sha256(rawVerifyToken);

  const created = await withTransaction(async (session) => {
    const [user] = await User.create(
      [
        {
          name: input.name.trim(),
          email,
          passwordHash,
          emailVerified: false,
          emailVerifyTokenHash: verifyTokenHash,
          emailVerifyExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      ],
      session ? { session } : undefined
    );

    const orgName = input.organizationName?.trim() || `${input.name.split(" ")[0]}'s Workspace`;
    const [org] = await Organization.create(
      [
        {
          name: orgName,
          slug: slugify(orgName),
          ownerId: user._id,
        },
      ],
      session ? { session } : undefined
    );

    await OrganizationMember.create(
      [
        {
          organizationId: org._id,
          userId: user._id,
          role: "ORG_OWNER",
        },
      ],
      session ? { session } : undefined
    );

    await Subscription.create(
      [
        {
          organizationId: org._id,
          plan: "FREE",
          status: "ACTIVE",
        },
      ],
      session ? { session } : undefined
    );

    await ActivityLog.create(
      [
        {
          organizationId: org._id,
          actorId: user._id,
          action: "ORGANIZATION_CREATED",
          targetType: "Organization",
          targetId: org._id.toString(),
        },
      ],
      session ? { session } : undefined
    );

    return { user, org };
  });

  await emailProvider.sendEmail({
    to: created.user.email,
    subject: "Verify your TeamMind email",
    html: `<p>Welcome to TeamMind, ${created.user.name}!</p><p>Verify token: <code>${rawVerifyToken}</code></p>`,
  });

  const tokens = await issueTokenPair(created.user, meta);

  return {
    user: {
      id: created.user._id.toString(),
      name: created.user.name,
      email: created.user.email,
      emailVerified: created.user.emailVerified,
      avatarUrl: created.user.avatarUrl,
      isSuperAdmin: created.user.isSuperAdmin,
    },
    organization: {
      id: created.org._id.toString(),
      name: created.org.name,
      slug: created.org.slug,
      plan: created.org.plan,
      role: "ORG_OWNER",
    },
    verificationToken: env.NODE_ENV === "test" ? rawVerifyToken : undefined,
    ...tokens,
  };
}

export async function loginUser(input: { email: string; password: string }, meta: SessionMeta) {
  const user = await User.findOne({ email: input.email.toLowerCase() });
  if (!user || !user.passwordHash) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const tokens = await issueTokenPair(user, meta);
  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      avatarUrl: user.avatarUrl,
      isSuperAdmin: user.isSuperAdmin,
    },
    ...tokens,
  };
}

export async function rotateRefreshToken(rawRefreshToken: string, meta: SessionMeta) {
  if (!rawRefreshToken) {
    throw new UnauthorizedError("Missing refresh token");
  }

  let decoded: { sub: string; fam: string };
  try {
    decoded = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET) as { sub: string; fam: string };
  } catch {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  const tokenHash = sha256(rawRefreshToken);
  const existingSession = await RefreshToken.findOne({ tokenHash });

  if (!existingSession) {
    throw new UnauthorizedError("Refresh session not found");
  }

  if (existingSession.revokedAt) {
    // Refresh token reuse detected -> revoke entire token family
    await RefreshToken.updateMany(
      { familyId: existingSession.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new UnauthorizedError("Refresh token reuse detected; all sessions in family revoked");
  }

  if (existingSession.expiresAt <= new Date()) {
    throw new UnauthorizedError("Refresh session expired");
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new UnauthorizedError("User no longer exists");
  }

  const nextTokens = await issueTokenPair(user, meta, existingSession.familyId);
  existingSession.revokedAt = new Date();
  existingSession.replacedByHash = sha256(nextTokens.refreshToken);
  await existingSession.save();

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      avatarUrl: user.avatarUrl,
      isSuperAdmin: user.isSuperAdmin,
    },
    ...nextTokens,
  };
}

export async function logoutSession(rawRefreshToken?: string, sessionId?: string) {
  if (rawRefreshToken) {
    await RefreshToken.updateOne(
      { tokenHash: sha256(rawRefreshToken) },
      { $set: { revokedAt: new Date() } }
    );
  }
  if (sessionId) {
    await RefreshToken.updateOne({ _id: sessionId }, { $set: { revokedAt: new Date() } });
  }
}

export async function verifyEmailToken(rawToken: string) {
  const tokenHash = sha256(rawToken);
  const user = await User.findOne({
    emailVerifyTokenHash: tokenHash,
    emailVerifyExpiresAt: { $gt: new Date() },
  });
  if (!user) {
    throw new ValidationError("Invalid or expired email verification token");
  }
  user.emailVerified = true;
  user.emailVerifyTokenHash = undefined;
  user.emailVerifyExpiresAt = undefined;
  await user.save();
  return { emailVerified: true };
}

export async function requestPasswordReset(email: string) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return { sent: true };
  }
  const rawToken = generateRandomToken(24);
  user.passwordResetTokenHash = sha256(rawToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  await emailProvider.sendEmail({
    to: user.email,
    subject: "Reset your TeamMind password",
    html: `<p>Use this reset token within 1 hour: <code>${rawToken}</code></p>`,
  });

  return {
    sent: true,
    resetToken: env.NODE_ENV === "test" ? rawToken : undefined,
  };
}

export async function resetUserPassword(rawToken: string, newPassword: string) {
  const tokenHash = sha256(rawToken);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  });
  if (!user) {
    throw new ValidationError("Invalid or expired password reset token");
  }
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  return { passwordReset: true };
}

export async function googleOAuthLogin(
  input: { idToken?: string; email?: string; name?: string },
  meta: SessionMeta
) {
  let email = input.email?.toLowerCase();
  let name = input.name;
  let googleId = "";

  if (input.idToken && env.GOOGLE_CLIENT_ID) {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(input.idToken)}`
    );
    if (!res.ok) {
      throw new UnauthorizedError("Invalid Google OAuth token");
    }
    const payload = (await res.json()) as {
      aud?: string;
      email?: string;
      name?: string;
      sub?: string;
    };
    if (payload.aud !== env.GOOGLE_CLIENT_ID || !payload.email) {
      throw new UnauthorizedError("Google OAuth audience mismatch");
    }
    email = payload.email.toLowerCase();
    name = payload.name ?? email.split("@")[0];
    googleId = payload.sub ?? "";
  } else if (!email) {
    throw new ValidationError("Google idToken or configured OAuth profile is required");
  }

  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      email,
      name: name ?? email.split("@")[0],
      googleId: googleId || `google_${generateRandomToken(8)}`,
      emailVerified: true,
    });
  }

  const tokens = await issueTokenPair(user, meta);
  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      avatarUrl: user.avatarUrl,
      isSuperAdmin: user.isSuperAdmin,
    },
    ...tokens,
  };
}

export async function listUserSessions(userId: string) {
  return RefreshToken.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select("userAgent ipAddress createdAt expiresAt")
    .sort({ createdAt: -1 })
    .lean();
}

export async function revokeUserSession(userId: string, sessionId: string) {
  const session = await RefreshToken.findOne({ _id: sessionId, userId });
  if (!session) {
    throw new NotFoundError("Session not found");
  }
  session.revokedAt = new Date();
  await session.save();
  return { revoked: true };
}
