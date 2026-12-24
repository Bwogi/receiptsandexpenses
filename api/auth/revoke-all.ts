import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearSessionCookie, verifyActiveUserSession } from '../_lib/auth.js';
import { getPool } from '../_lib/db.js';
import { assertSameOrigin, sendJson } from '../_lib/http.js';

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

    await getPool().query(
      'UPDATE users SET token_version = token_version + 1 WHERE id = $1',
      [user.id]
    );

    clearSessionCookie(res);
    sendJson(res, 200, { ok: true });
  } catch (err) {
    console.error('[api/auth/revoke-all] Error:', err);
    sendJson(res, 500, { error: 'Could not revoke sessions. Please try again.' });
  }
}
