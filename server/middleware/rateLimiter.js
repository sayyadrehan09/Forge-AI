/**
 * Create a lightweight in-memory IP rate limiter middleware.
 * @param {{ windowMs?: number, maxRequests?: number }} [options]
 */
export const createRateLimiter = ({
  windowMs = 60_000,
  maxRequests = 30,
} = {}) => {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        error: `Too many requests. Please retry in ${retryAfterSec}s.`,
      });
    }

    entry.count += 1;
    return next();
  };
};
