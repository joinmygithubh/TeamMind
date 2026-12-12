import type { NextFunction, Request, Response } from "express";
import { env } from "../../config/env.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as authService from "./auth.service.js";

const REFRESH_COOKIE_NAME = "refreshToken";

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/api/v1/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function getMeta(req: Request) {
  return {
    userAgent: req.headers["user-agent"] ?? "unknown",
    ipAddress: req.ip ?? "unknown",
  };
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.registerUser(req.body, getMeta(req));
    setRefreshCookie(res, result.refreshToken);
    sendSuccess(
      res,
      {
        user: result.user,
        organization: result.organization,
        accessToken: result.accessToken,
        ...(result.verificationToken ? { verificationToken: result.verificationToken } : {}),
      },
      201,
      "Account created successfully"
    );
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.loginUser(req.body, getMeta(req));
    setRefreshCookie(res, result.refreshToken);
    sendSuccess(res, { user: result.user, accessToken: result.accessToken });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const token =
      (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ??
      (req.body?.refreshToken as string | undefined) ??
      "";
    const result = await authService.rotateRefreshToken(token, getMeta(req));
    setRefreshCookie(res, result.refreshToken);
    sendSuccess(res, { user: result.user, accessToken: result.accessToken });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logoutSession(token, req.user?.sessionId);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/v1/auth" });
    sendSuccess(res, { loggedOut: true });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.verifyEmailToken(req.body.token);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.requestPasswordReset(req.body.email);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.resetUserPassword(req.body.token, req.body.password);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function googleAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.googleOAuthLogin(req.body, getMeta(req));
    setRefreshCookie(res, result.refreshToken);
    sendSuccess(res, { user: result.user, accessToken: result.accessToken });
  } catch (err) {
    next(err);
  }
}

export async function getSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const sessions = await authService.listUserSessions(req.user!.id);
    sendSuccess(res, sessions);
  } catch (err) {
    next(err);
  }
}

export async function revokeSession(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.revokeUserSession(req.user!.id, req.params.sessionId);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}
