import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearSessionCookie } from '../_lib/auth.js';
import { assertSameOrigin, sendJson } from '../_lib/http.js';

export default function handler(req: VercelRequest, res: VercelResponse): void {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (!assertSameOrigin(req, res)) return;

  clearSessionCookie(res);
  sendJson(res, 200, { ok: true });
}
