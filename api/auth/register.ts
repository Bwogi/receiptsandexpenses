import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  hashPassword,
  isAdminEmail,
  isValidEmail,
  normalizeEmail,
  setSessionCookie,
  signSessionToken,
} from '../_lib/auth.js';
import { ensureSchema, getPool } from '../_lib/db.js';
import { assertSameOrigin, isPlainAppData, parseJsonBody, sendJson } from '../_lib/http.js';
import { consumeRateLimit, getClientIpHash } from '../_lib/rateLimit.js';

interface RegisterBody {
  email?: string;
  password?: string;
  displayName?: string;
  initialData?: Record<string, unknown>;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (!assertSameOrigin(req, res)) return;

  const body = parseJsonBody<RegisterBody>(req);
  if (!body) {
    sendJson(res, 400, { error: 'Invalid request body.' });
    return;
  }

  const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const displayName =
    typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 80) : '';

  if (!isValidEmail(email)) {
    sendJson(res, 400, { error: 'Please enter a valid email address.' });
    return;
  }

  if (password.length < 8) {
    sendJson(res, 400, { error: 'Password must be at least 8 characters.' });
    return;
  }

  if (password.length > 128) {
    sendJson(res, 400, { error: 'Password is too long.' });
    return;
  }

  try {
    await ensureSchema();

    const ipHash = getClientIpHash(req);
    const ipLimit = await consumeRateLimit(`reg:ip:${ipHash}`, 5, 900);
    if (!ipLimit.allowed) {
      res.setHeader('Retry-After', String(ipLimit.retryAfterSeconds));
      sendJson(res, 429, {
        error: 'Too many signup attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const pool = getPool();

    const existing = await pool.query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );
    if (existing.rows.length > 0) {
      sendJson(res, 409, {
        error: 'An account with this email already exists. Try signing in instead.',
      });
      return;
    }

    const passwordHash = hashPassword(password);
    const insertRes = await pool.query<{
      id: string;
      email: string;
      display_name: string;
      token_version: number;
    }>(
      `INSERT INTO users (email, password_hash, display_name, token_version)
       VALUES ($1, $2, $3, 1)
       RETURNING id, email, display_name, token_version`,
      [email, passwordHash, displayName]
    );
    const user = insertRes.rows[0];

    let savedData: Record<string, unknown> | null = null;
    let updatedAt: string | null = null;

    if (isPlainAppData(body.initialData)) {
      const serialized = JSON.stringify(body.initialData);
      if (serialized.length <= 512_000) {
        const stateRes = await pool.query<{ data: Record<string, unknown>; updated_at: string }>(
          `INSERT INTO user_app_state (user_id, data, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           RETURNING data, updated_at::text`,
          [user.id, serialized]
        );
        savedData = stateRes.rows[0]?.data ?? null;
        updatedAt = stateRes.rows[0]?.updated_at ?? null;
      }
    }

    const token = signSessionToken(user.id, user.email, user.token_version);
    setSessionCookie(res, token);

    sendJson(res, 201, {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        isAdmin: isAdminEmail(user.email),
      },
      data: savedData,
      updatedAt,
    });
  } catch (err: unknown) {
    const pgCode = (err as { code?: string })?.code;
    if (pgCode === '23505') {
      sendJson(res, 409, {
        error: 'An account with this email already exists. Try signing in instead.',
      });
      return;
    }
    console.error('[api/auth/register] Error:', err);
    sendJson(res, 500, { error: 'Could not create account. Please try again.' });
  }
}
