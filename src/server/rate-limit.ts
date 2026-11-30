/**
 * Small in-memory fixed-window rate limiter.
 * Fine for a single server; replace with Redis if the app is ever scaled out.
 */
type Bucket = { count: number; resetAt: number };

export function createRateLimiter(opts: { limit: number; windowMs: number }) {
  const buckets = new Map<string, Bucket>();

  return {
    /** Records a hit. Returns whether it's allowed and seconds until reset. */
    hit(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
      let b = buckets.get(key);
      if (!b || b.resetAt <= now) {
        b = { count: 0, resetAt: now + opts.windowMs };
        buckets.set(key, b);
      }
      b.count++;
      if (buckets.size > 10_000) {
        for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
      }
      return { allowed: b.count <= opts.limit, retryAfterSeconds: Math.ceil((b.resetAt - now) / 1000) };
    },
    reset(key: string) {
      buckets.delete(key);
    },
  };
}

// 10 failed logins per 15 minutes per IP + email.
export const loginLimiter = createRateLimiter({ limit: 10, windowMs: 15 * 60_000 });
