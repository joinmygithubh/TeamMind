import http from "http";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { getRedisClient } from "./config/redis.js";
import { initSocketServer } from "./sockets/socketServer.js";
import { startDocumentWorker } from "./workers/documentWorker.js";

async function bootstrap() {
  await connectDatabase();
  const redis = getRedisClient();
  if (redis) {
    await redis.connect().catch(() => {
      logger.warn("Redis not reachable on startup; using in-memory fallback");
    });
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);
  startDocumentWorker();

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "TeamMind server listening");
  });
}

bootstrap().catch((err) => {
  logger.error({ err }, "Failed to start server");
  process.exit(1);
});
