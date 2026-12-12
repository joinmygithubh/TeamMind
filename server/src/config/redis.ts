import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

let redisClient: Redis | null = null;
let redisReady = false;

export function getRedisClient(): Redis | null {
  if (!env.REDIS_URL || env.NODE_ENV === "test") return null;
  if (!redisClient) {
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
      lazyConnect: true,
    });
    redisClient.on("ready", () => {
      redisReady = true;
    });
    redisClient.on("error", (err: Error) => {
      redisReady = false;
      logger.debug({ err }, "Redis unavailable, falling back to in-memory mode");
    });
  }
  return redisClient;
}

export function isRedisAvailable(): boolean {
  return Boolean(redisClient && redisReady);
}

const memoryCache = new Map<string, { value: string; expiresAt: number }>();

export async function cacheGet(key: string): Promise<string | null> {
  const client = getRedisClient();
  if (client && redisReady) {
    try {
      return await client.get(key);
    } catch {
      // Fallback
    }
  }
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value;
}

export async function cacheSet(key: string, value: string, ttlSeconds = 60): Promise<void> {
  const client = getRedisClient();
  if (client && redisReady) {
    try {
      await client.set(key, value, "EX", ttlSeconds);
      return;
    } catch {
      // Fallback
    }
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

export async function cacheDel(key: string): Promise<void> {
  const client = getRedisClient();
  if (client && redisReady) {
    try {
      await client.del(key);
    } catch {
      // Ignore
    }
  }
  memoryCache.delete(key);
}
