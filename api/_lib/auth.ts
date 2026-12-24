import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getPool } from './db.js';

export const SESSION_COOKIE_NAME = 'm2d_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

// Constant-time dummy scrypt hash used when an email is not found during login
const DUMMY_PASSWORD_HASH =
  'scrypt$00112233445566778899aabbccddeeff$' +
  '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff' +
  '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';

export interface SessionPayload {
  uid: string;
  email: string;
  ver: number;
  exp: number;
}

export interface ActiveUser {
  id: string;
  email: string;
  displayName: string;
  tokenVersion: number;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error('AUTH_SECRET environment variable is missing or too short.');
  }
  return secret;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isAdminEmail(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL || '';
  if (!raw.trim()) return false;
  const normalized = normalizeEmail(email);
  const allowed = raw
    .split(',')
    .map((e) => normalizeEmail(e))
    .filter(Boolean);
  return allowed.includes(normalized);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;

  const expected = Buffer.from(hashHex, 'hex');
  const derived = crypto.scryptSync(password, salt, expected.length, {
    N: 16384,
    r: 8,
    p: 1,
  });
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function runDummyPasswordCheck(password: string): void {
  verifyPassword(password, DUMMY_PASSWORD_HASH);
}

export function signSessionToken(uid: string, email: string, tokenVersion = 1): string {
  const payload: SessionPayload = {
    uid,
    email,
    ver: tokenVersion,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);

  try {
    const expectedSig = crypto
      .createHmac('sha256', getAuthSecret())
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    if (
      typeof parsed.uid !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    const ver = typeof parsed.ver === 'number' && Number.isInteger(parsed.ver) ? parsed.ver : 1;
    return { uid: parsed.uid, email: parsed.email, ver, exp: parsed.exp };
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function getSessionFromRequest(req: VercelRequest): SessionPayload | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Verifies BOTH the HMAC session cookie AND the user's current token_version in Postgres
 * so password changes and "Sign out all devices" revoke stolen/old tokens immediately.
 */
export async function verifyActiveUserSession(
  req: VercelRequest,
  res: VercelResponse
): Promise<ActiveUser | null> {
  const session = getSessionFromRequest(req);
  if (!session) return null;

  await ensureSchema();
  const userRes = await getPool().query<{
    id: string;
    email: string;
    display_name: string;
    token_version: number;
  }>(
    'SELECT id, email, display_name, token_version FROM users WHERE id = $1',
    [session.uid]
  );

  const user = userRes.rows[0];
  if (!user || user.token_version !== session.ver) {
    clearSessionCookie(res);
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    displayName: user.display_name,
    tokenVersion: user.token_version,
  };
}

function isSecureCookie(): boolean {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

export function setSessionCookie(res: VercelResponse, token: string): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isSecureCookie()) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: VercelResponse): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecureCookie()) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}
