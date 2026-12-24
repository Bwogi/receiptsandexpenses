import type { VercelRequest, VercelResponse } from '@vercel/node';

export function sendJson(res: VercelResponse, status: number, payload: unknown): void {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.status(status).json(payload);
}

/**
 * Defense-in-depth CSRF check for state-changing requests (POST, PUT, DELETE, PATCH).
 * Verifies that any browser-supplied Origin/Referer header matches the request Host.
 */
export function assertSameOrigin(req: VercelRequest, res: VercelResponse): boolean {
  const rawOrigin =
    (typeof req.headers.origin === 'string' && req.headers.origin) ||
    (typeof req.headers.referer === 'string' && req.headers.referer) ||
    '';

  if (!rawOrigin) {
    // Non-browser API clients (curl/health monitors) do not send Origin/Referer
    return true;
  }

  const forwardedHost =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0]?.trim().toLowerCase()
      : '';
  const hostHeader =
    typeof req.headers.host === 'string' ? req.headers.host.trim().toLowerCase() : '';
  const expectedHost = forwardedHost || hostHeader;

  if (!expectedHost) return true;

  try {
    const parsedOrigin = new URL(rawOrigin);
    if (parsedOrigin.host.toLowerCase() === expectedHost) {
      return true;
    }
  } catch {
    // Invalid Origin URL falls through to 403
  }

  sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
  return false;
}

export function parseJsonBody<T = Record<string, unknown>>(req: VercelRequest): T | null {
  const raw = req.body;
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'string') {
    if (raw.length > 512_000) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') {
    return raw as T;
  }
  return null;
}

export function isPlainAppData(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (!record.settings || typeof record.settings !== 'object' || Array.isArray(record.settings)) {
    return false;
  }
  if (!record.days || typeof record.days !== 'object' || Array.isArray(record.days)) {
    return false;
  }
  return true;
}

export function hasLoggedEntries(data: unknown): boolean {
  if (!isPlainAppData(data)) return false;
  const days = data.days as Record<string, { entries?: unknown[] }>;
  const hasIncome = Object.values(days).some(
    (day) => Array.isArray(day?.entries) && day.entries.length > 0
  );
  const receipts = (data as { receipts?: unknown[] }).receipts;
  const hasReceipts = Array.isArray(receipts) && receipts.length > 0;
  return hasIncome || hasReceipts;
}
