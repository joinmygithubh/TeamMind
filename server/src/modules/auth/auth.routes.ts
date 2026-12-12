import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { validateRequest } from "../../middleware/validate.js";
import * as authController from "./auth.controller.js";
import {
  forgotPasswordSchema,
  googleOAuthSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./auth.validator.js";

const router = Router();

const authLimiter = rateLimit({ namespace: "auth", maxRequests: 25, windowSeconds: 60 });

router.post("/register", authLimiter, validateRequest({ body: registerSchema }), authController.register);
router.post("/login", authLimiter, validateRequest({ body: loginSchema }), authController.login);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);
router.post("/verify-email", validateRequest({ body: verifyEmailSchema }), authController.verifyEmail);
router.post("/forgot-password", authLimiter, validateRequest({ body: forgotPasswordSchema }), authController.forgotPassword);
router.post("/reset-password", authLimiter, validateRequest({ body: resetPasswordSchema }), authController.resetPassword);
router.post("/google", authLimiter, validateRequest({ body: googleOAuthSchema }), authController.googleAuth);
router.get("/sessions", authenticate, authController.getSessions);
router.delete("/sessions/:sessionId", authenticate, authController.revokeSession);

export default router;
