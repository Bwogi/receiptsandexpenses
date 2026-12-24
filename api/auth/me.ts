import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isAdminEmail, verifyActiveUserSession } from '../_lib/auth.js';
import { getPool } from '../_lib/db.js';
import { sendJson } from '../_lib/http.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const user = await verifyActiveUserSession(req, res);
    if (!user) {
      sendJson(res, 200, { user: null, data: null, updatedAt: null });
      return;
    }

    const stateRes = await getPool().query<{ data: Record<string, unknown>; updated_at: string }>(
      'SELECT data, updated_at::text FROM user_app_state WHERE user_id = $1',
      [user.id]
    );

    sendJson(res, 200, {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        isAdmin: isAdminEmail(user.email),
      },
      data: stateRes.rows[0]?.data ?? null,
      updatedAt: stateRes.rows[0]?.updated_at ?? null,
    });
  } catch (err) {
    console.error('[api/auth/me] Error:', err);
    sendJson(res, 500, { error: 'Could not verify session.' });
  }
}
