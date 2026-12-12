import type { NextFunction, Request, Response } from "express";
import { getRedisClient, isRedisAvailable } from "../config/redis.js";
import { RateLimitError } from "../utils/errors.js";

const localWindows = new Map<string, { count: number; expiresAt: number }>();

export async function consumeRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; resetIn: number }> {
  const redis = getRedisClient();
  if (redis && isRedisAvailable()) {
    try {
      const rKey = `rl:${key}`;
      const count = await redis.incr(rKey);
      if (count === 1) {
        await redis.expire(rKey, windowSeconds);
      }
      const ttl = await redis.ttl(rKey);
      return {
        allowed: count <= maxRequests,
        remaining: Math.max(0, maxRequests - count),
        resetIn: ttl > 0 ? ttl : windowSeconds,
      };
    } catch {
      // Fall back to in-memory counter
    }
  }

  const now = Date.now();
  const entry = localWindows.get(key);
  if (!entry || entry.expiresAt <= now) {
    localWindows.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: maxRequests - 1, resetIn: windowSeconds };
  }

  entry.count += 1;
  return {
    allowed: entry.count <= maxRequests,
    remaining: Math.max(0, maxRequests - entry.count),
    resetIn: Math.max(1, Math.ceil((entry.expiresAt - now) / 1000)),
  };
}

export function rateLimit(options: {
  namespace: string;
  maxRequests: number;
  windowSeconds: number;
  keyBy?: (req: Request) => string;
}) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const identity =
        options.keyBy?.(req) ??
        req.user?.id ??
        req.ip ??
        "anonymous";
      const result = await consumeRateLimit(
        `${options.namespace}:${identity}`,
        options.maxRequests,
        options.windowSeconds
      );

      res.setHeader("X-RateLimit-Limit", String(options.maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(result.remaining));
      res.setHeader("X-RateLimit-Reset", String(result.resetIn));

      if (!result.allowed) {
        throw new RateLimitError(
          `Rate limit exceeded for ${options.namespace}. Retry in ${result.resetIn}s.`
        );
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
