type LimitResult = { ok: boolean; remaining: number };

/**
 * Shared rate limiting for serverless deployments. Configure Upstash Redis in
 * production; the in-memory fallback is intentionally development-only because
 * it cannot coordinate requests across instances.
 */
const localBuckets = new Map<string, { count: number; reset: number }>();

export async function rateLimit(key: string, limit = 5, windowMs = 60_000): Promise<LimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (url && token) {
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
    const bucket = `${key}:${Math.floor(Date.now() / windowMs)}`;
    const response = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([
        ['INCR', bucket],
        ['EXPIRE', bucket, windowSeconds],
      ]),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('Rate-limit service unavailable');
    const result = await response.json();
    const count = Number(result?.[0]?.result);
    if (!Number.isFinite(count)) throw new Error('Invalid rate-limit response');
    return { ok: count <= limit, remaining: Math.max(0, limit - count) };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Production rate limiting is not configured. Set Upstash Redis credentials.');
  }

  const now = Date.now();
  const current = localBuckets.get(key);
  if (!current || current.reset <= now) {
    localBuckets.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, remaining: limit - 1 };
  }
  if (current.count >= limit) return { ok: false, remaining: 0 };
  current.count += 1;
  return { ok: true, remaining: limit - current.count };
}
