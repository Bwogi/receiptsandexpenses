import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  isAdminEmail,
  isValidEmail,
  normalizeEmail,
  runDummyPasswordCheck,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '../_lib/auth.js';
import { ensureSchema, getPool } from '../_lib/db.js';
import {
  assertSameOrigin,
  hasLoggedEntries,
  isPlainAppData,
  parseJsonBody,
  sendJson,
} from '../_lib/http.js';
import { clearRateLimit, consumeRateLimit, getClientIpHash } from '../_lib/rateLimit.js';

interface LoginBody {
  email?: string;
  password?: string;
  localData?: Record<string, unknown>;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (!assertSameOrigin(req, res)) return;

  const body = parseJsonBody<LoginBody>(req);
  if (!body) {
    sendJson(res, 400, { error: 'Invalid request body.' });
    return;
  }

  const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidEmail(email) || !password) {
    sendJson(res, 400, { error: 'Please enter both email and password.' });
    return;
  }

  try {
    await ensureSchema();

    const ipHash = getClientIpHash(req);
    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit(`login:ip:${ipHash}`, 20, 900),
      consumeRateLimit(`login:email:${email}`, 10, 900),
    ]);

    if (!ipLimit.allowed || !emailLimit.allowed) {
      const retryAfter = Math.max(ipLimit.retryAfterSeconds, emailLimit.retryAfterSeconds);
      res.setHeader('Retry-After', String(retryAfter));
      sendJson(res, 429, {
        error: 'Too many sign-in attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const pool = getPool();

    const userRes = await pool.query<{
      id: string;
      email: string;
      password_hash: string;
      display_name: string;
      token_version: number;
    }>(
      'SELECT id, email, password_hash, display_name, token_version FROM users WHERE email = $1',
      [email]
    );

    const user = userRes.rows[0];
    if (!user) {
      // Constant-time scrypt execution prevents email-enumeration timing side-channels
      runDummyPasswordCheck(password);
      sendJson(res, 401, { error: 'Invalid email or password.' });
      return;
    }

    if (!verifyPassword(password, user.password_hash)) {
      sendJson(res, 401, { error: 'Invalid email or password.' });
      return;
    }

    // Clear per-email failed attempt counter on valid login
    await clearRateLimit(`login:email:${email}`);

    const stateRes = await pool.query<{ data: Record<string, unknown>; updated_at: string }>(
      'SELECT data, updated_at::text FROM user_app_state WHERE user_id = $1',
      [user.id]
    );

    let cloudData = stateRes.rows[0]?.data ?? null;
    let updatedAt = stateRes.rows[0]?.updated_at ?? null;

    if (
      (!cloudData || !hasLoggedEntries(cloudData)) &&
      isPlainAppData(body.localData) &&
      hasLoggedEntries(body.localData)
    ) {
      const serialized = JSON.stringify(body.localData);
      if (serialized.length <= 512_000) {
        const seeded = await pool.query<{ data: Record<string, unknown>; updated_at: string }>(
          `INSERT INTO user_app_state (user_id, data, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (user_id)
           DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
           RETURNING data, updated_at::text`,
          [user.id, serialized]
        );
        cloudData = seeded.rows[0]?.data ?? cloudData;
        updatedAt = seeded.rows[0]?.updated_at ?? updatedAt;
      }
    }

    const token = signSessionToken(user.id, user.email, user.token_version);
    setSessionCookie(res, token);

    sendJson(res, 200, {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        isAdmin: isAdminEmail(user.email),
      },
      data: cloudData,
      updatedAt,
    });
  } catch (err) {
    console.error('[api/auth/login] Error:', err);
    sendJson(res, 500, { error: 'Could not sign in. Please try again.' });
  }
}
