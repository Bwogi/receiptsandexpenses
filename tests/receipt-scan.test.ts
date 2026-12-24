import { afterEach, describe, expect, it, vi } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import handler from '../api/receipts/scan';

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let jsonPayload: unknown = null;

  const res = {
    setHeader(key: string, value: string) {
      headers[key.toLowerCase()] = value;
      return res;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      jsonPayload = payload;
      return res;
    },
  } as unknown as VercelResponse;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonPayload as Record<string, unknown>,
  };
}

describe('POST /api/receipts/scan (Claude Vision primary + Gemini fallback)', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('returns 503 AI_NOT_CONFIGURED when neither ANTHROPIC_API_KEY nor GEMINI_API_KEY is set', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.RECEIPT_AI_PROVIDER;

    const req = {
      method: 'POST',
      headers: {},
      body: { imageBase64: 'AAAA', mimeType: 'image/jpeg', todayKey: '2026-12-23' },
    } as unknown as VercelRequest;

    const mock = createMockRes();
    await handler(req, mock.res);

    expect(mock.getStatus()).toBe(503);
    expect(mock.getBody().code).toBe('AI_NOT_CONFIGURED');
  });

  it('uses Claude Vision (Anthropic Messages API) when ANTHROPIC_API_KEY is set and enriches tracking links', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-ant-test-key';
    delete process.env.GEMINI_API_KEY;

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'claude-sonnet-4-6',
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              merchant: 'United States Postal Service (USPS)',
              merchantLocation: '4255 Campus Dr Ste A100, Irvine, CA 92616',
              date: '2026-12-23',
              time: '03:33 PM',
              total: 12.4,
              paymentMethod: 'Cash ($20.00 paid · $7.60 change)',
              receiptType: 'shipping',
              category: 'Shipping & Mail',
              summary: 'Priority Mail package to Sacramento, CA 95833 · Est. delivery Mon Dec 28',
              highlights: [
                {
                  label: 'Tracking Number',
                  value: '9505 5146 9719 6357 2480 20',
                  kind: 'tracking',
                  importance: 'high',
                },
                {
                  label: 'Expected Delivery',
                  value: 'Mon, Dec 28, 2026',
                  kind: 'deadline',
                  importance: 'high',
                  dateIso: '2026-12-28',
                },
                {
                  label: 'Marked on Receipt',
                  value: 'Checkmarks next to Expected Delivery & Tracking #',
                  kind: 'handwritten',
                  importance: 'medium',
                },
              ],
              items: [{ name: 'Priority Mail', quantity: 1, total: 12.4 }],
              isBusiness: true,
              isTaxDeductible: true,
            }),
          },
        ],
      }),
    } as Response);

    const req = {
      method: 'POST',
      headers: {},
      body: {
        imageBase64: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        mimeType: 'image/jpeg',
        todayKey: '2026-12-23',
      },
    } as unknown as VercelRequest;

    const mock = createMockRes();
    await handler(req, mock.res);

    expect(mock.getStatus()).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect((init?.headers as Record<string, string>)['x-api-key']).toBe('sk-ant-test-key');
    expect((init?.headers as Record<string, string>)['anthropic-version']).toBe('2023-06-01');

    const body = mock.getBody();
    expect(body.provider).toBe('anthropic');
    expect(body.model).toBe('claude-sonnet-4-6');
    const receipt = body.receipt as {
      merchant: string;
      total: number;
      highlights: Array<{ kind: string; actionUrl?: string; copyable?: boolean }>;
    };
    expect(receipt.merchant).toContain('USPS');
    expect(receipt.total).toBe(12.4);
    const tracking = receipt.highlights.find((h) => h.kind === 'tracking');
    expect(tracking?.actionUrl).toContain('tools.usps.com');
    expect(tracking?.copyable).toBe(true);
  });
});
