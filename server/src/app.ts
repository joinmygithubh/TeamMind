import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { rateLimit } from "./middleware/rateLimit.js";
import { sanitizeBodyMiddleware } from "./middleware/validate.js";
import aiRoutes from "./modules/ai-assistant/ai.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import dashboardRoutes from "./modules/dashboard/dashboard.routes.js";
import discussionRoutes from "./modules/discussions/discussion.routes.js";
import documentRoutes from "./modules/documents/document.routes.js";
import notificationRoutes from "./modules/notifications/notification.routes.js";
import organizationRoutes from "./modules/organizations/organization.routes.js";
import projectRoutes from "./modules/projects/project.routes.js";
import searchRoutes from "./modules/search/search.routes.js";
import subscriptionRoutes, { stripeWebhookRouter } from "./modules/subscriptions/subscription.routes.js";
import taskRoutes from "./modules/tasks/task.routes.js";
import userRoutes from "./modules/users/user.routes.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
  app.use(compression());
  app.use(cookieParser());

  // Mount Stripe raw webhook route before express.json
  app.use("/api/v1/subscriptions", stripeWebhookRouter);

  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(sanitizeBodyMiddleware);

  app.use(
    "/api/v1",
    rateLimit({
      namespace: "api-global",
      maxRequests: 300,
      windowSeconds: 60,
    })
  );

  app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok", service: "teammind-server", env: env.NODE_ENV });
  });

  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/users", userRoutes);
  app.use("/api/v1/organizations", organizationRoutes);
  app.use("/api/v1/dashboard", dashboardRoutes);
  app.use("/api/v1/projects", projectRoutes);
  app.use("/api/v1/tasks", taskRoutes);
  app.use("/api/v1/documents", documentRoutes);
  app.use("/api/v1/discussions", discussionRoutes);
  app.use("/api/v1/notifications", notificationRoutes);
  app.use("/api/v1/subscriptions", subscriptionRoutes);
  app.use("/api/v1/ai", aiRoutes);
  app.use("/api/v1/search", searchRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
