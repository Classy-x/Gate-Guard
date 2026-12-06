import { redis } from '../redis.js';

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
}

/**
 * Sliding Window Counter Rate Limiting using Redis Sorted Sets (ZSET)
 * 
 * Why this is superior to Fixed Window:
 * Fixed windows allow 2x burst at the boundary (e.g. 60 requests at 11:59:59 and 60 at 12:00:01).
 * Sliding window evaluates a continuous rolling 60-second window.
 */
export async function checkRateLimit(
  keyIdentifier: string,
  limit: number,
  windowSeconds: number = 60
): Promise<RateLimitResult> {
  const now = Date.now();
  const clearBefore = now - windowSeconds * 1000;
  const redisKey = `ratelimit:${keyIdentifier}`;

  // Execute atomically in a single Redis pipeline round-trip
  const pipeline = redis.pipeline();

  // 1. Remove timestamps older than the current rolling window
  pipeline.zremrangebyscore(redisKey, 0, clearBefore);

  // 2. Count requests in the current window
  pipeline.zcard(redisKey);

  // 3. Add current request timestamp (with random salt to make score+member unique)
  const member = `${now}:${Math.random().toString(36).substring(2, 8)}`;
  pipeline.zadd(redisKey, now, member);

  // 4. Set TTL so inactive keys expire automatically
  pipeline.expire(redisKey, windowSeconds + 5);

  const results = await pipeline.exec();
  if (!results) {
    // If Redis fails, fail open or closed depending on policy (fail open here for resilience)
    return { allowed: true, limit, remaining: limit - 1, resetSeconds: windowSeconds };
  }

  // results[1] is result of zcard: [error, count]
  const currentCount = (results[1][1] as number) || 0;

  if (currentCount >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetSeconds: windowSeconds,
    };
  }

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - (currentCount + 1)),
    resetSeconds: windowSeconds,
  };
}
