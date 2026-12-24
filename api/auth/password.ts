import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  hashPassword,
  setSessionCookie,
  signSessionToken,
  verifyActiveUserSession,
  verifyPassword,
} from '../_lib/auth.js';
import { getPool } from '../_lib/db.js';
import { assertSameOrigin, parseJsonBody, sendJson } from '../_lib/http.js';
import { consumeRateLimit } from '../_lib/rateLimit.js';

interface ChangePasswordBody {
  currentPassword?: string;
  newPassword?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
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

    const limit = await consumeRateLimit(`pw:${user.id}`, 5, 900);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      sendJson(res, 429, { error: 'Too many password attempts. Please wait a few minutes.' });
      return;
    }

    const body = parseJsonBody<ChangePasswordBody>(req);
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || !newPassword) {
      sendJson(res, 400, { error: 'Enter both your current and new password.' });
      return;
    }
    if (newPassword.length < 8) {
      sendJson(res, 400, { error: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword.length > 128) {
      sendJson(res, 400, { error: 'New password is too long.' });
      return;
    }
    if (currentPassword === newPassword) {
      sendJson(res, 400, { error: 'New password must be different from your current password.' });
      return;
    }

    const pool = getPool();
    const rowRes = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1',
      [user.id]
    );
    const storedHash = rowRes.rows[0]?.password_hash;
    if (!storedHash || !verifyPassword(currentPassword, storedHash)) {
      sendJson(res, 401, { error: 'Current password is incorrect.' });
      return;
    }

    const nextHash = hashPassword(newPassword);
    const updated = await pool.query<{ token_version: number }>(
      `UPDATE users
       SET password_hash = $1, token_version = token_version + 1
       WHERE id = $2
       RETURNING token_version`,
      [nextHash, user.id]
    );

    const nextVersion = updated.rows[0]?.token_version ?? user.tokenVersion + 1;
    const freshToken = signSessionToken(user.id, user.email, nextVersion);
    setSessionCookie(res, freshToken);

    sendJson(res, 200, { ok: true });
  } catch (err) {
    console.error('[api/auth/password] Error:', err);
    sendJson(res, 500, { error: 'Could not update password. Please try again.' });
  }
}
