import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyActiveUserSession } from './_lib/auth.js';
import { getPool } from './_lib/db.js';
import { assertSameOrigin, isPlainAppData, parseJsonBody, sendJson } from './_lib/http.js';

interface SyncPutBody {
  data?: Record<string, unknown>;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'PUT') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (req.method === 'PUT' && !assertSameOrigin(req, res)) return;

  try {
    const user = await verifyActiveUserSession(req, res);
    if (!user) {
      sendJson(res, 401, { error: 'Not authenticated.' });
      return;
    }

    const pool = getPool();

    if (req.method === 'GET') {
      const stateRes = await pool.query<{ data: Record<string, unknown>; updated_at: string }>(
        'SELECT data, updated_at::text FROM user_app_state WHERE user_id = $1',
        [user.id]
      );
      sendJson(res, 200, {
        data: stateRes.rows[0]?.data ?? null,
        updatedAt: stateRes.rows[0]?.updated_at ?? null,
      });
      return;
    }

    const body = parseJsonBody<SyncPutBody>(req);
    if (!body || !isPlainAppData(body.data)) {
      sendJson(res, 400, { error: 'Invalid sync payload.' });
      return;
    }

    const serialized = JSON.stringify(body.data);
    if (serialized.length > 2_000_000) {
      sendJson(res, 413, { error: 'Sync payload exceeds maximum size.' });
      return;
    }

    const upsertRes = await pool.query<{ updated_at: string }>(
      `INSERT INTO user_app_state (user_id, data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (user_id)
       DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
       RETURNING updated_at::text`,
      [user.id, serialized]
    );

    const settings = body.data.settings as { userName?: unknown } | undefined;
    if (typeof settings?.userName === 'string' && settings.userName.trim()) {
      await pool.query('UPDATE users SET display_name = $1 WHERE id = $2', [
        settings.userName.trim().slice(0, 80),
        user.id,
      ]);
    }

    sendJson(res, 200, {
      ok: true,
      updatedAt: upsertRes.rows[0]?.updated_at ?? new Date().toISOString(),
    });
  } catch (err) {
    console.error('[api/sync] Error:', err);
    sendJson(res, 500, { error: 'Sync failed. Please try again.' });
  }
}
