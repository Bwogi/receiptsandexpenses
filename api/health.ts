import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getPool } from './_lib/db.js';
import { sendJson } from './_lib/http.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    await ensureSchema();
    const { rows } = await getPool().query<{ server_time: string }>(
      'SELECT NOW()::text AS server_time'
    );
    sendJson(res, 200, {
      ok: true,
      db: 'connected',
      serverTime: rows[0]?.server_time ?? null,
    });
  } catch (err) {
    console.error('[api/health] Database health check failed:', err);
    sendJson(res, 503, {
      ok: false,
      db: 'error',
      error: 'Database connection unavailable',
    });
  }
}
