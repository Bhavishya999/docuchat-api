import type { MiddlewareHandler } from 'hono';
import { ErrorCode } from '../types/index.js';

interface Entry {
  count: number;
  resetAt: number;
}

export function rateLimiter(maxRequests: number, windowMs: number): MiddlewareHandler {
  const store = new Map<string, Entry>();
  let reqsSinceClean = 0;

  return async (c, next) => {
    const ip =
      c.req.header('x-forwarded-for')?.split(',')[0].trim() ??
      c.req.header('x-real-ip') ??
      'local';

    const now = Date.now();

    // Prune expired entries periodically to prevent unbounded memory growth
    if (++reqsSinceClean > 1000) {
      reqsSinceClean = 0;
      for (const [key, entry] of store) {
        if (now > entry.resetAt) store.delete(key);
      }
    }

    const entry = store.get(ip);

    if (!entry || now > entry.resetAt) {
      store.set(ip, { count: 1, resetAt: now + windowMs });
    } else if (entry.count >= maxRequests) {
      return c.json(
        {
          success: false as const,
          error: {
            code: ErrorCode.RATE_LIMITED,
            message: 'Too many requests. Please slow down and try again.',
          },
        },
        429,
      );
    } else {
      entry.count++;
    }

    await next();
  };
}
