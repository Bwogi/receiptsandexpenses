import type { VercelRequest, VercelResponse } from '@vercel/node';
import { assertSameOrigin, sendJson } from '../_lib/http.js';

interface ScanReceiptRequestBody {
  imageBase64?: string;
  mimeType?: string;
  todayKey?: string;
}

const CLAUDE_ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const GEMINI_ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const VALID_TYPES = new Set([
  'shipping',
  'retail',
  'dining',
  'groceries',
  'fuel_auto',
  'medical',
  'travel',
  'service',
  'utilities',
  'general',
]);

const VALID_CATEGORIES = new Set([
  'Shipping & Mail',
  'Supplies & Gear',
  'Groceries',
  'Dining & Coffee',
  'Fuel & Auto',
  'Health & Medical',
  'Travel & Lodging',
  'Home & Services',
  'Bills & Utilities',
  'Shopping',
  'Other',
]);

const VALID_HIGHLIGHT_KINDS = new Set([
  'tracking',
  'deadline',
  'date',
  'code',
  'coverage',
  'policy',
  'phone',
  'url',
  'location',
  'vehicle',
  'medical',
  'handwritten',
  'detail',
]);

function safeUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^(tel:|mailto:)/i.test(trimmed)) return trimmed;
  const normalized = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)
      ? `https://${trimmed}`
      : '';
  if (!normalized) return undefined;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return undefined;
  }
  return undefined;
}

function buildTrackingUrl(value: string, merchant: string): { url: string; label: string } | null {
  const compact = value.replace(/[^A-Za-z0-9]/g, '');
  if (compact.length < 10) return null;
  const m = merchant.toLowerCase();
  if (compact.toUpperCase().startsWith('1Z') || m.includes('ups')) {
    return {
      url: `https://www.ups.com/track?tracknum=${encodeURIComponent(compact)}`,
      label: 'Track on UPS',
    };
  }
  if (m.includes('usps') || m.includes('postal') || /^(94|93|92|95|91|70)\d{18,22}$/.test(compact)) {
    return {
      url: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodeURIComponent(compact)}`,
      label: 'Track on USPS',
    };
  }
  if (m.includes('fedex')) {
    return {
      url: `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(compact)}`,
      label: 'Track on FedEx',
    };
  }
  if (m.includes('dhl')) {
    return {
      url: `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${encodeURIComponent(compact)}`,
      label: 'Track on DHL',
    };
  }
  return null;
}

function buildExtractionPrompt(todayKey: string): string {
  return `You are an expert personal receipt intelligence assistant for everyday people.
Analyze this receipt photo thoroughly — including the header, line items, payment block, fine print, policies, support links/phones, AND any handwritten notes, checkmarks, circles, or arrows drawn on the receipt.

Every receipt is different. Your job is NOT just to capture the total, but to capture the genuinely useful details a regular person will be relieved to find 2 weeks or 6 months later when they look up this receipt.

Return ONLY valid JSON matching this exact structure (no markdown fences, no commentary):
{
  "merchant": "Clear merchant name (e.g., United States Postal Service (USPS))",
  "merchantLocation": "Branch / street address / city, state ZIP if shown, else null",
  "date": "YYYY-MM-DD (use ${todayKey} only if no date is visible)",
  "time": "HH:MM AM/PM if visible, else null",
  "total": 12.40,
  "subtotal": null,
  "tax": null,
  "tip": null,
  "currency": "$",
  "paymentMethod": "e.g., Cash ($20.00 paid · $7.60 change) or Visa •••• 4242, else null",
  "receiptType": "one of: shipping | retail | dining | groceries | fuel_auto | medical | travel | service | utilities | general",
  "category": "one of: Shipping & Mail | Supplies & Gear | Groceries | Dining & Coffee | Fuel & Auto | Health & Medical | Travel & Lodging | Home & Services | Bills & Utilities | Shopping | Other",
  "summary": "One clear, friendly plain-English sentence summarizing what this receipt is and its most important detail(s).",
  "highlights": [
    {
      "label": "Short clear label (e.g., Tracking Number, Expected Delivery, Return Deadline, Insurance Coverage, Marked on Receipt)",
      "value": "Exact extracted value",
      "kind": "one of: tracking | deadline | date | code | coverage | policy | phone | url | location | vehicle | medical | handwritten | detail",
      "importance": "high | medium | info",
      "actionUrl": "Optional https:// or tel: URL if actionable (e.g. tracking URL, claims URL, tel: phone)",
      "actionLabel": "Short action button label (e.g., Track on USPS, File claim, Call support)",
      "dateIso": "Optional YYYY-MM-DD if this highlight represents a future/important date such as expected delivery, return-by deadline, pickup date, or due date",
      "copyable": true
    }
  ],
  "items": [
    {
      "name": "Product or service name",
      "quantity": 1,
      "unitPrice": 12.40,
      "total": 12.40,
      "details": "Optional sub-details printed under the item (e.g., destination, weight, SKU, size, modifiers)"
    }
  ],
  "isBusiness": false,
  "isTaxDeductible": false,
  "rawText": "Compact plain-text transcription of the key text on the receipt for search"
}

Adaptive highlight rules by receipt type:
- shipping (USPS, UPS, FedEx, DHL): MUST extract Tracking Number(s) (importance: high, copyable: true), Expected Delivery Date (kind: deadline, dateIso: YYYY-MM-DD, importance: high), Destination city/state/ZIP (kind: location, importance: high), Insurance coverage + claim URL if printed (kind: coverage, importance: high), Package weight, Refund/return policy, Receipt # / UFN / Clerk, Customer service phone (tel:).
- retail / electronics: Return/exchange deadline (compute exact YYYY-MM-DD dateIso from purchase date + return window if stated), Warranty terms, Serial/IMEI/Model #, Order/Receipt #, Loyalty savings, Store phone.
- dining / coffee: Tip amount & % of subtotal, Server/Table/Guests, Split/business meal context.
- fuel_auto / parking: Gallons & price/gal, Fuel grade, Vehicle/VIN/Odometer/Plate, Parts/labor warranty, Entry/exit times.
- medical / pharmacy: Rx #, Copay vs insurance covered, FSA/HSA eligibility note, Refills left, Provider phone.
- travel / hotel / rideshare: Confirmation/PNR code, Check-in/Check-out or Flight/Trip dates (dateIso), Route/Pickup-Dropoff, Cancellation policy.
- service / repairs / utilities: Pickup/Completion/Due date (dateIso), Ticket/Invoice/Account #, Service warranty, Provider contact.
- HANDWRITTEN / MARKED DETAILS (any receipt): If someone drew checkmarks, circles, arrows, underlines, or wrote notes by hand on the receipt, include a highlight with kind "handwritten" describing what they marked!

Rules:
- Never invent values not on the receipt.
- Put the 3–4 most useful details first with importance "high".
- Keep highlights concise (typically 4 to 9 items) — only genuinely helpful facts, never generic fluff.
- All monetary numbers must be JSON numbers (no $ signs inside total/subtotal/tax/tip).`;
}

function parseScanBody(req: VercelRequest): ScanReceiptRequestBody | null {
  const raw = req.body;
  if (!raw) return null;
  if (typeof raw === 'string') {
    if (raw.length > 7_000_000) return null;
    try {
      return JSON.parse(raw) as ScanReceiptRequestBody;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') {
    return raw as ScanReceiptRequestBody;
  }
  return null;
}

function roundMoney(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  return Math.round(v * 100) / 100;
}

function extractJsonObject(rawOutput: string): Record<string, unknown> | null {
  const cleaned = rawOutput
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fallback: slice outermost JSON object if model included any surrounding text
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const sliced = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
        if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) {
          return sliced as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

class VisionProviderError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function callClaudeVision(params: {
  apiKey: string;
  model: string;
  mimeType: string;
  base64: string;
  prompt: string;
}): Promise<{ rawOutput: string; model: string }> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': params.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: params.model,
      max_tokens: 2048,
      temperature: 0.1,
      system:
        'You are a precise receipt extraction engine. Respond ONLY with a single valid JSON object matching the user schema, with no markdown fences or extra prose.',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: params.mimeType,
                data: params.base64,
              },
            },
            {
              type: 'text',
              text: params.prompt,
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('[api/receipts/scan] Claude Vision API error:', response.status, errText.slice(0, 300));
    if (response.status === 401 || response.status === 403) {
      throw new VisionProviderError(
        'Anthropic rejected ANTHROPIC_API_KEY. Make sure you pasted the full secret key (starts with sk-ant-...), not the key ID.',
        502,
        'AI_AUTH_ERROR'
      );
    }
    if (response.status === 400 && /credit|billing|balance/i.test(errText)) {
      throw new VisionProviderError(
        'Your Anthropic API account needs active API credits to scan receipts.',
        502,
        'AI_BILLING_ERROR'
      );
    }
    throw new VisionProviderError(
      'Could not read that receipt with Claude Vision right now. Please retry or use manual entry.',
      502,
      'AI_UPSTREAM_ERROR'
    );
  }

  const payload = (await response.json()) as {
    model?: string;
    content?: Array<{ type?: string; text?: string }>;
  };

  const rawOutput =
    payload.content
      ?.filter((block) => block.type === 'text' && typeof block.text === 'string')
      .map((block) => block.text ?? '')
      .join('')
      .trim() ?? '';

  return { rawOutput, model: payload.model || params.model };
}

async function callGeminiVision(params: {
  apiKey: string;
  model: string;
  mimeType: string;
  base64: string;
  prompt: string;
}): Promise<{ rawOutput: string; model: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: params.prompt },
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.base64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini Vision API error (${response.status}): ${errText.slice(0, 300)}`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const rawOutput =
    payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim() ?? '';

  return { rawOutput, model: params.model };
}

function selectProvider(): { provider: 'anthropic' | 'gemini'; apiKey: string; model: string } | null {
  const preferred = (process.env.RECEIPT_AI_PROVIDER || '').trim().toLowerCase();
  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  const anthropicModel = process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-4-6';
  const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  if (preferred === 'gemini' && geminiKey) {
    return { provider: 'gemini', apiKey: geminiKey, model: geminiModel };
  }
  if (anthropicKey) {
    return { provider: 'anthropic', apiKey: anthropicKey, model: anthropicModel };
  }
  if (geminiKey) {
    return { provider: 'gemini', apiKey: geminiKey, model: geminiModel };
  }
  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  if (!assertSameOrigin(req, res)) return;

  const selected = selectProvider();
  if (!selected) {
    sendJson(res, 503, {
      code: 'AI_NOT_CONFIGURED',
      error:
        'AI receipt scanning is not configured yet. Add ANTHROPIC_API_KEY (Claude Vision) in your environment variables, or use Paste Receipt Text / Manual Entry below.',
    });
    return;
  }

  const body = parseScanBody(req);
  if (!body || typeof body.imageBase64 !== 'string' || !body.imageBase64.trim()) {
    sendJson(res, 400, { error: 'Receipt image is required.' });
    return;
  }

  // Strip optional data URL prefix if caller passed one
  let base64 = body.imageBase64.trim();
  let mimeType = (body.mimeType || 'image/jpeg').toLowerCase().trim();
  const dataUrlMatch = base64.match(/^data:([^;]+);base64,(.+)$/s);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase().trim();
    base64 = dataUrlMatch[2].trim();
  }
  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';

  const allowedMimes =
    selected.provider === 'anthropic' ? CLAUDE_ALLOWED_MIME_TYPES : GEMINI_ALLOWED_MIME_TYPES;
  if (!allowedMimes.has(mimeType)) {
    sendJson(res, 400, { error: 'Unsupported image format. Please upload JPG, PNG, or WebP.' });
    return;
  }

  if (base64.length > 6_500_000) {
    sendJson(res, 413, { error: 'Receipt image is too large. Please try a smaller photo.' });
    return;
  }

  const todayKey =
    typeof body.todayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayKey)
      ? body.todayKey
      : new Date().toISOString().slice(0, 10);

  const prompt = buildExtractionPrompt(todayKey);

  try {
    const result =
      selected.provider === 'anthropic'
        ? await callClaudeVision({
            apiKey: selected.apiKey,
            model: selected.model,
            mimeType,
            base64,
            prompt,
          })
        : await callGeminiVision({
            apiKey: selected.apiKey,
            model: selected.model,
            mimeType,
            base64,
            prompt,
          });

    if (!result.rawOutput) {
      sendJson(res, 502, { error: 'AI returned an empty response. Please try a clearer photo.' });
      return;
    }

    const extracted = extractJsonObject(result.rawOutput);
    if (!extracted) {
      console.error('[api/receipts/scan] Failed to parse AI JSON:', result.rawOutput.slice(0, 300));
      sendJson(res, 502, { error: 'Could not parse receipt data. Please try a clearer photo.' });
      return;
    }

    const merchant =
      typeof extracted.merchant === 'string' && extracted.merchant.trim()
        ? extracted.merchant.trim().slice(0, 100)
        : 'Scanned Receipt';

    const receiptType =
      typeof extracted.receiptType === 'string' && VALID_TYPES.has(extracted.receiptType)
        ? extracted.receiptType
        : 'general';

    const category =
      typeof extracted.category === 'string' && VALID_CATEGORIES.has(extracted.category)
        ? extracted.category
        : 'Other';

    const rawHighlights = Array.isArray(extracted.highlights) ? extracted.highlights : [];
    const highlights = rawHighlights
      .filter(
        (h): h is Record<string, unknown> =>
          Boolean(h) &&
          typeof h === 'object' &&
          typeof (h as Record<string, unknown>).label === 'string' &&
          typeof (h as Record<string, unknown>).value === 'string'
      )
      .slice(0, 12)
      .map((h, idx) => {
        const kind =
          typeof h.kind === 'string' && VALID_HIGHLIGHT_KINDS.has(h.kind) ? h.kind : 'detail';
        const value = String(h.value).trim().slice(0, 280);
        let actionUrl = safeUrl(h.actionUrl);
        let actionLabel =
          typeof h.actionLabel === 'string' && h.actionLabel.trim()
            ? h.actionLabel.trim().slice(0, 40)
            : undefined;

        if (kind === 'tracking' && !actionUrl) {
          const carrier = buildTrackingUrl(value, merchant);
          if (carrier) {
            actionUrl = carrier.url;
            actionLabel = actionLabel ?? carrier.label;
          }
        }
        if (kind === 'phone' && !actionUrl) {
          const digits = value.replace(/\D/g, '');
          if (digits.length >= 7) {
            actionUrl = `tel:${digits}`;
            actionLabel = actionLabel ?? 'Call';
          }
        }

        return {
          id: `ai_hl_${idx}_${Date.now().toString(36)}`,
          label: String(h.label).trim().slice(0, 80),
          value,
          kind,
          importance:
            h.importance === 'high' || h.importance === 'medium' || h.importance === 'info'
              ? h.importance
              : idx < 3
                ? 'high'
                : 'medium',
          actionUrl,
          actionLabel,
          dateIso:
            typeof h.dateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.dateIso)
              ? h.dateIso
              : undefined,
          copyable:
            typeof h.copyable === 'boolean'
              ? h.copyable
              : kind === 'tracking' || kind === 'code' || kind === 'phone',
        };
      });

    const rawItems = Array.isArray(extracted.items) ? extracted.items : [];
    const items = rawItems
      .filter(
        (it): it is Record<string, unknown> =>
          Boolean(it) &&
          typeof it === 'object' &&
          typeof (it as Record<string, unknown>).name === 'string' &&
          String((it as Record<string, unknown>).name).trim().length > 0
      )
      .slice(0, 40)
      .map((it, idx) => ({
        id: `ai_it_${idx}_${Date.now().toString(36)}`,
        name: String(it.name).trim().slice(0, 120),
        quantity:
          typeof it.quantity === 'number' && Number.isFinite(it.quantity) && it.quantity > 0
            ? it.quantity
            : undefined,
        unitPrice: roundMoney(it.unitPrice),
        total: roundMoney(it.total),
        details:
          typeof it.details === 'string' && it.details.trim()
            ? it.details.trim().slice(0, 240)
            : undefined,
      }));

    const receipt = {
      merchant,
      merchantLocation:
        typeof extracted.merchantLocation === 'string' && extracted.merchantLocation.trim()
          ? extracted.merchantLocation.trim().slice(0, 180)
          : undefined,
      date:
        typeof extracted.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(extracted.date)
          ? extracted.date
          : todayKey,
      time:
        typeof extracted.time === 'string' && extracted.time.trim()
          ? extracted.time.trim().slice(0, 24)
          : undefined,
      total: roundMoney(extracted.total) ?? 0,
      subtotal: roundMoney(extracted.subtotal),
      tax: roundMoney(extracted.tax),
      tip: roundMoney(extracted.tip),
      currency:
        typeof extracted.currency === 'string' && extracted.currency.trim()
          ? extracted.currency.trim().slice(0, 8)
          : '$',
      paymentMethod:
        typeof extracted.paymentMethod === 'string' && extracted.paymentMethod.trim()
          ? extracted.paymentMethod.trim().slice(0, 100)
          : undefined,
      receiptType,
      category,
      summary:
        typeof extracted.summary === 'string' && extracted.summary.trim()
          ? extracted.summary.trim().slice(0, 280)
          : `${merchant} receipt`,
      highlights,
      items,
      isBusiness: Boolean(extracted.isBusiness),
      isTaxDeductible: Boolean(extracted.isTaxDeductible),
      rawText:
        typeof extracted.rawText === 'string' && extracted.rawText.trim()
          ? extracted.rawText.trim().slice(0, 4000)
          : undefined,
      scanSource: 'ai' as const,
    };

    sendJson(res, 200, { receipt, provider: selected.provider, model: result.model });
  } catch (err) {
    if (err instanceof VisionProviderError) {
      sendJson(res, err.status, { code: err.code, error: err.message });
      return;
    }
    console.error('[api/receipts/scan] Error:', err);
    sendJson(res, 502, {
      error: 'Could not read that receipt right now. Please retry or use manual entry.',
    });
  }
}
