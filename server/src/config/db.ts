import mongoose, { type ClientSession } from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";

export async function connectDatabase(uri = env.MONGODB_URI): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(uri, {
    autoIndex: env.NODE_ENV !== "production",
  });
  logger.info("Connected to MongoDB");
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Runs work inside a MongoDB multi-document transaction when connected to a replica set / Atlas,
 * and falls back cleanly on standalone local mongod instances.
 */
export async function withTransaction<T>(
  fn: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const topologyType = (mongoose.connection.getClient() as unknown as {
    topology?: { description?: { type?: string } };
  })?.topology?.description?.type;

  const supportsTransactions =
    topologyType === "ReplicaSetWithPrimary" || topologyType === "Sharded";

  if (!supportsTransactions) {
    return fn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
