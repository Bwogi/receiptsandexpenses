import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  clearSessionCookie,
  verifyActiveUserSession,
  verifyPassword,
} from '../_lib/auth.js';
import { getPool } from '../_lib/db.js';
import { assertSameOrigin, parseJsonBody, sendJson } from '../_lib/http.js';
import { consumeRateLimit } from '../_lib/rateLimit.js';

interface DeleteAccountBody {
  password?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'DELETE') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (!assertSameOrigin(req, res)) return;

  try {
    const user = await verifyActiveUserSession(req, res);
    if (!user) {
      sendJson(res, 401, { error: 'Not authenticated.' });
      return;
    }

    const limit = await consumeRateLimit(`del:${user.id}`, 5, 900);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      sendJson(res, 429, { error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    const body = parseJsonBody<DeleteAccountBody>(req);
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!password) {
      sendJson(res, 400, { error: 'Enter your password to confirm account deletion.' });
      return;
    }

    const pool = getPool();
    const rowRes = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1',
      [user.id]
    );
    const storedHash = rowRes.rows[0]?.password_hash;
    if (!storedHash || !verifyPassword(password, storedHash)) {
      sendJson(res, 401, { error: 'Incorrect password.' });
      return;
    }

    // ON DELETE CASCADE automatically removes user_app_state
    await pool.query('DELETE FROM users WHERE id = $1', [user.id]);
    clearSessionCookie(res);

    sendJson(res, 200, { ok: true });
  } catch (err) {
    console.error('[api/auth/account] Error:', err);
    sendJson(res, 500, { error: 'Could not delete account. Please try again.' });
  }
}
