import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  hashPassword,
  isAdminEmail,
  isValidEmail,
  normalizeEmail,
  parseCookies,
  runDummyPasswordCheck,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from '../api/_lib/auth';
import { assertSameOrigin } from '../api/_lib/http';

describe('API auth crypto, CSRF & validation helpers', () => {
  const originalSecret = process.env.AUTH_SECRET;

  beforeEach(() => {
    process.env.AUTH_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.AUTH_SECRET;
    } else {
      process.env.AUTH_SECRET = originalSecret;
    }
  });

  it('normalizes and validates email addresses', () => {
    expect(normalizeEmail('  User@Example.COM ')).toBe('user@example.com');
    expect(isValidEmail('user@example.com')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('hashes and verifies passwords with unique random salts and supports constant-time dummy check', () => {
    const hash1 = hashPassword('MySecurePass123!');
    const hash2 = hashPassword('MySecurePass123!');
    expect(hash1).not.toBe(hash2);
    expect(verifyPassword('MySecurePass123!', hash1)).toBe(true);
    expect(verifyPassword('WrongPassword!', hash1)).toBe(false);
    expect(verifyPassword('MySecurePass123!', 'malformed')).toBe(false);
    expect(() => runDummyPasswordCheck('AnyPassword123!')).not.toThrow();
  });

  it('signs and verifies HMAC session tokens with token_version and rejects tampering', () => {
    const token = signSessionToken('user-uuid-123', 'demo@more2day.app', 3);
    const payload = verifySessionToken(token);
    expect(payload).not.toBeNull();
    expect(payload?.uid).toBe('user-uuid-123');
    expect(payload?.email).toBe('demo@more2day.app');
    expect(payload?.ver).toBe(3);

    const [encoded, sig] = token.split('.');
    const tamperedSig = sig.slice(0, -1) + (sig.endsWith('a') ? 'b' : 'a');
    expect(verifySessionToken(`${encoded}.${tamperedSig}`)).toBeNull();
    expect(verifySessionToken('invalid')).toBeNull();
  });

  it('parses cookie headers safely', () => {
    const cookies = parseCookies('foo=bar; m2d_session=abc.123%3D; empty=');
    expect(cookies.foo).toBe('bar');
    expect(cookies.m2d_session).toBe('abc.123=');
    expect(cookies.empty).toBe('');
  });

  it('blocks cross-origin state-changing requests while allowing same-origin requests', () => {
    let statusCode = 0;
    const mockRes = {
      setHeader: () => {},
      status: (code: number) => {
        statusCode = code;
        return { json: () => {} };
      },
    } as unknown as VercelResponse;

    const sameOriginReq = {
      headers: {
        host: 'more2day.vercel.app',
        origin: 'https://more2day.vercel.app',
      },
    } as unknown as VercelRequest;
    expect(assertSameOrigin(sameOriginReq, mockRes)).toBe(true);

    const crossOriginReq = {
      headers: {
        host: 'more2day.vercel.app',
        origin: 'https://evil-attacker.example',
      },
    } as unknown as VercelRequest;
    expect(assertSameOrigin(crossOriginReq, mockRes)).toBe(false);
    expect(statusCode).toBe(403);
  });

  it('checks admin emails fail-closed and case-insensitively', () => {
    const prev = process.env.ADMIN_EMAILS;
    try {
      delete process.env.ADMIN_EMAILS;
      delete process.env.ADMIN_EMAIL;
      expect(isAdminEmail('bwogi@duck.com')).toBe(false);

      process.env.ADMIN_EMAILS = 'bwogi@duck.com, Andrew.Bwogi@gmail.com ';
      expect(isAdminEmail('BWOGI@DUCK.COM')).toBe(true);
      expect(isAdminEmail('andrew.bwogi@gmail.com')).toBe(true);
      expect(isAdminEmail('random@user.com')).toBe(false);
    } finally {
      if (prev === undefined) delete process.env.ADMIN_EMAILS;
      else process.env.ADMIN_EMAILS = prev;
    }
  });
});
