import crypto from 'node:crypto';
import type { VercelRequest } from '@vercel/node';
import { getPool } from './db.js';

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function getClientIpHash(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : '') ||
    (typeof req.headers['x-real-ip'] === 'string' ? req.headers['x-real-ip'].trim() : '') ||
    req.socket?.remoteAddress ||
    'unknown';

  return crypto.createHash('sha256').update(`m2d-ip:${rawIp}`).digest('hex').slice(0, 16);
}

export async function consumeRateLimit(
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const pool = getPool();

  const { rows } = await pool.query<{
    attempts: number;
    blocked_seconds: number | null;
  }>(
    `INSERT INTO auth_rate_limits (key, attempts, window_start, blocked_until)
     VALUES ($1, 1, NOW(), NULL)
     ON CONFLICT (key) DO UPDATE SET
       attempts = CASE
         WHEN auth_rate_limits.blocked_until IS NOT NULL AND auth_rate_limits.blocked_until > NOW()
           THEN auth_rate_limits.attempts + 1
         WHEN auth_rate_limits.window_start < NOW() - ($2 * INTERVAL '1 second')
           THEN 1
         ELSE auth_rate_limits.attempts + 1
       END,
       window_start = CASE
         WHEN auth_rate_limits.blocked_until IS NOT NULL AND auth_rate_limits.blocked_until > NOW()
           THEN auth_rate_limits.window_start
         WHEN auth_rate_limits.window_start < NOW() - ($2 * INTERVAL '1 second')
           THEN NOW()
         ELSE auth_rate_limits.window_start
       END,
       blocked_until = CASE
         WHEN auth_rate_limits.blocked_until IS NOT NULL AND auth_rate_limits.blocked_until > NOW()
           THEN auth_rate_limits.blocked_until
         WHEN auth_rate_limits.window_start < NOW() - ($2 * INTERVAL '1 second')
           THEN NULL
         WHEN auth_rate_limits.attempts + 1 > $3
           THEN NOW() + ($2 * INTERVAL '1 second')
         ELSE NULL
       END
     RETURNING
       attempts,
       CASE
         WHEN blocked_until IS NOT NULL AND blocked_until > NOW()
           THEN CEIL(EXTRACT(EPOCH FROM (blocked_until - NOW())))::int
         ELSE NULL
       END AS blocked_seconds`,
    [key, windowSeconds, maxAttempts]
  );

  // Opportunistic cleanup of stale rows older than 24h (keeps table tiny)
  if (Math.random() < 0.05) {
    void pool
      .query(`DELETE FROM auth_rate_limits WHERE window_start < NOW() - INTERVAL '24 hours'`)
      .catch(() => {});
  }

  const row = rows[0];
  if (row?.blocked_seconds && row.blocked_seconds > 0) {
    return { allowed: false, retryAfterSeconds: row.blocked_seconds };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function clearRateLimit(key: string): Promise<void> {
  try {
    await getPool().query('DELETE FROM auth_rate_limits WHERE key = $1', [key]);
  } catch {
    // Non-critical cleanup
  }
}
