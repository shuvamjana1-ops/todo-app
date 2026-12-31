/**
 * Fixed-window per-client rate limiter.
 * Disabled when max <= 0.
 */
export function createRateLimiter({ max = 120, windowMs = 60_000 } = {}) {
  const buckets = new Map();

  function sweepExpired(now) {
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }

  return {
    check(clientKey, now = Date.now()) {
      if (max <= 0) {
        return { allowed: true, remaining: Infinity, retryAfterSeconds: 0 };
      }

      if (buckets.size > 1000) {
        sweepExpired(now);
      }

      let entry = buckets.get(clientKey);
      if (!entry || entry.resetAt <= now) {
        entry = { count: 0, resetAt: now + windowMs };
        buckets.set(clientKey, entry);
      }

      entry.count += 1;
      const allowed = entry.count <= max;
      const remaining = Math.max(0, max - entry.count);
      const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

      return { allowed, remaining, retryAfterSeconds };
    },
  };
}
