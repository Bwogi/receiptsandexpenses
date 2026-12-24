import type {
  ExpenseCategoryBreakdownItem,
  ExpensePeriodSummary,
  ReceiptCategory,
  ReceiptHighlight,
  ReceiptHighlightKind,
  ReceiptLineItem,
  ReceiptRecord,
  ReceiptType,
  UpcomingReceiptAlert,
} from '../types';
import { diffDays } from './dates';
import { roundMoney } from './calculator';

export const RECEIPT_TYPES: Array<{
  value: ReceiptType;
  label: string;
  shortLabel: string;
  defaultCategory: ReceiptCategory;
  description: string;
}> = [
  {
    value: 'shipping',
    label: 'Shipping & Postal',
    shortLabel: 'Shipping',
    defaultCategory: 'Shipping & Mail',
    description: 'Tracking #, delivery date, destination, weight, insurance & claims',
  },
  {
    value: 'retail',
    label: 'Retail & Electronics',
    shortLabel: 'Retail',
    defaultCategory: 'Shopping',
    description: 'Return deadline, warranty, serial #, order/receipt # & store info',
  },
  {
    value: 'dining',
    label: 'Dining & Coffee',
    shortLabel: 'Dining',
    defaultCategory: 'Dining & Coffee',
    description: 'Subtotal, tax, tip %, server/table & meal notes',
  },
  {
    value: 'groceries',
    label: 'Groceries & Market',
    shortLabel: 'Groceries',
    defaultCategory: 'Groceries',
    description: 'Itemized basket, loyalty savings, coupons & payment details',
  },
  {
    value: 'fuel_auto',
    label: 'Fuel, Parking & Auto',
    shortLabel: 'Fuel & Auto',
    defaultCategory: 'Fuel & Auto',
    description: 'Gallons, price/gal, vehicle/odometer, parts warranty & mileage',
  },
  {
    value: 'medical',
    label: 'Health & Pharmacy',
    shortLabel: 'Medical',
    defaultCategory: 'Health & Medical',
    description: 'Rx #, copay vs insurance, FSA/HSA eligibility & refills',
  },
  {
    value: 'travel',
    label: 'Travel & Lodging',
    shortLabel: 'Travel',
    defaultCategory: 'Travel & Lodging',
    description: 'Confirmation/PNR, check-in/out dates, route & cancellation policy',
  },
  {
    value: 'service',
    label: 'Services & Repairs',
    shortLabel: 'Services',
    defaultCategory: 'Home & Services',
    description: 'Pickup/service date, claim ticket #, work warranty & contact info',
  },
  {
    value: 'utilities',
    label: 'Bills & Utilities',
    shortLabel: 'Bills',
    defaultCategory: 'Bills & Utilities',
    description: 'Account #, service period, due date & confirmation #',
  },
  {
    value: 'general',
    label: 'General Receipt',
    shortLabel: 'General',
    defaultCategory: 'Other',
    description: 'Merchant, payment, reference numbers & key notes',
  },
];

export const RECEIPT_CATEGORIES: ReceiptCategory[] = [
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
];

export const HIGHLIGHT_KIND_LABELS: Record<ReceiptHighlightKind, string> = {
  tracking: 'Tracking #',
  deadline: 'Important Date / Deadline',
  date: 'Key Date',
  code: 'Reference / Receipt #',
  coverage: 'Insurance / Warranty',
  policy: 'Policy / Terms',
  phone: 'Support Phone',
  url: 'Helpful Link',
  location: 'Destination / Location',
  vehicle: 'Fuel / Vehicle Detail',
  medical: 'Rx / FSA / Medical',
  handwritten: 'Marked / Handwritten',
  detail: 'Key Detail',
};

export const QUICK_HIGHLIGHT_TEMPLATES: Record<
  ReceiptType,
  Array<{ label: string; kind: ReceiptHighlightKind; placeholder: string; copyable?: boolean }>
> = {
  shipping: [
    { label: 'Tracking Number', kind: 'tracking', placeholder: 'e.g., 9505 5146 9719...', copyable: true },
    { label: 'Expected Delivery', kind: 'deadline', placeholder: 'e.g., Mon Dec 28, 2026' },
    { label: 'Destination', kind: 'location', placeholder: 'e.g., Sacramento, CA 95833' },
    { label: 'Insurance Coverage', kind: 'coverage', placeholder: 'e.g., Up to $100 included' },
  ],
  retail: [
    { label: 'Return Deadline', kind: 'deadline', placeholder: 'e.g., Jan 22, 2027 (30 days)' },
    { label: 'Warranty', kind: 'coverage', placeholder: 'e.g., 1-year manufacturer warranty' },
    { label: 'Serial / Order #', kind: 'code', placeholder: 'e.g., ORD-88412', copyable: true },
    { label: 'Return Policy', kind: 'policy', placeholder: 'e.g., Receipt required within 30 days' },
  ],
  dining: [
    { label: 'Tip Breakdown', kind: 'detail', placeholder: 'e.g., $6.00 (18%)' },
    { label: 'Server / Table', kind: 'detail', placeholder: 'e.g., Table 12 · Alex' },
    { label: 'Business / Guests', kind: 'detail', placeholder: 'e.g., Client lunch (2 people)' },
  ],
  groceries: [
    { label: 'Total Savings', kind: 'detail', placeholder: 'e.g., Saved $8.45 with member card' },
    { label: 'Receipt / Order #', kind: 'code', placeholder: 'e.g., #40291', copyable: true },
  ],
  fuel_auto: [
    { label: 'Fuel Volume & Rate', kind: 'vehicle', placeholder: 'e.g., 11.42 gal @ $4.29/gal' },
    { label: 'Odometer / Vehicle', kind: 'vehicle', placeholder: 'e.g., 64,210 mi' },
    { label: 'Parts / Labor Warranty', kind: 'coverage', placeholder: 'e.g., 12 mo / 12,000 mi' },
  ],
  medical: [
    { label: 'Rx / Claim #', kind: 'medical', placeholder: 'e.g., Rx #7482910', copyable: true },
    { label: 'FSA / HSA Eligible', kind: 'medical', placeholder: 'Eligible medical expense' },
    { label: 'Insurance Covered', kind: 'coverage', placeholder: 'e.g., Copay $15 · Plan paid $82' },
  ],
  travel: [
    { label: 'Confirmation Code', kind: 'code', placeholder: 'e.g., PNR X8K2LM', copyable: true },
    { label: 'Check-In / Travel Date', kind: 'date', placeholder: 'e.g., Dec 28 – Dec 30' },
    { label: 'Cancellation Deadline', kind: 'deadline', placeholder: 'e.g., Free cancel until Dec 26' },
  ],
  service: [
    { label: 'Pickup / Completion Date', kind: 'deadline', placeholder: 'e.g., Ready Fri Dec 26' },
    { label: 'Ticket / Invoice #', kind: 'code', placeholder: 'e.g., Ticket #194', copyable: true },
    { label: 'Work Warranty', kind: 'coverage', placeholder: 'e.g., 90-day service guarantee' },
    { label: 'Provider Phone', kind: 'phone', placeholder: 'e.g., (555) 234-5678' },
  ],
  utilities: [
    { label: 'Account / Invoice #', kind: 'code', placeholder: 'e.g., Acct 9940-21', copyable: true },
    { label: 'Billing Period', kind: 'date', placeholder: 'e.g., Nov 15 – Dec 14' },
    { label: 'Due / Auto-Pay Date', kind: 'deadline', placeholder: 'e.g., Paid Dec 23' },
  ],
  general: [
    { label: 'Receipt / Reference #', kind: 'code', placeholder: 'e.g., #840-59260101', copyable: true },
    { label: 'Important Date', kind: 'deadline', placeholder: 'e.g., Valid until Jan 31' },
    { label: 'Support Contact', kind: 'phone', placeholder: 'e.g., 1-800-555-0199' },
  ],
};

export function getReceiptTypeMeta(type: ReceiptType) {
  return RECEIPT_TYPES.find((t) => t.value === type) ?? RECEIPT_TYPES[RECEIPT_TYPES.length - 1];
}

/**
 * Only permit safe external links (http, https, tel, mailto) extracted from receipt text.
 */
export function getSafeActionUrl(rawUrl?: string): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (/^(tel:|mailto:)/i.test(trimmed)) {
    return trimmed;
  }
  const normalized = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)
      ? `https://${trimmed}`
      : '';
  if (!normalized) return undefined;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Detects major shipping carriers from a tracking code + merchant context and generates a live tracking URL.
 */
export function buildCarrierTrackingUrl(
  trackingValue: string,
  merchantHint = ''
): { url: string; label: string } | null {
  const compact = trackingValue.replace(/[^A-Za-z0-9]/g, '');
  if (compact.length < 10) return null;
  const hint = merchantHint.toLowerCase();

  if (compact.toUpperCase().startsWith('1Z') || hint.includes('ups')) {
    return {
      url: `https://www.ups.com/track?tracknum=${encodeURIComponent(compact)}`,
      label: 'Track on UPS',
    };
  }
  if (
    hint.includes('usps') ||
    hint.includes('postal') ||
    /^(94|93|92|95|91|70|23|03)\d{18,22}$/.test(compact)
  ) {
    return {
      url: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodeURIComponent(compact)}`,
      label: 'Track on USPS',
    };
  }
  if (hint.includes('fedex') || /^\d{12,15}$/.test(compact)) {
    return {
      url: `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(compact)}`,
      label: 'Track on FedEx',
    };
  }
  if (hint.includes('dhl')) {
    return {
      url: `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${encodeURIComponent(compact)}`,
      label: 'Track on DHL',
    };
  }
  return null;
}

export function getDateCountdown(
  dateIso: string,
  todayKey: string
): { label: string; daysUntil: number; tone: 'urgent' | 'upcoming' | 'today' | 'past' } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return null;
  const days = diffDays(todayKey, dateIso);
  if (days === 0) {
    return { label: 'Today', daysUntil: 0, tone: 'today' };
  }
  if (days === 1) {
    return { label: 'Tomorrow', daysUntil: 1, tone: 'urgent' };
  }
  if (days > 1 && days <= 5) {
    return { label: `In ${days} days`, daysUntil: days, tone: 'urgent' };
  }
  if (days > 5) {
    return { label: `In ${days} days`, daysUntil: days, tone: 'upcoming' };
  }
  if (days === -1) {
    return { label: 'Yesterday', daysUntil: -1, tone: 'past' };
  }
  return { label: `${Math.abs(days)}d ago`, daysUntil: days, tone: 'past' };
}

export function getReceiptsForDate(receipts: ReceiptRecord[] | undefined, dateKey: string): ReceiptRecord[] {
  if (!Array.isArray(receipts)) return [];
  return receipts
    .filter((r) => r.date === dateKey)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export function getReceiptsForRange(
  receipts: ReceiptRecord[] | undefined,
  startKey: string,
  endKey: string
): ReceiptRecord[] {
  if (!Array.isArray(receipts)) return [];
  return receipts
    .filter((r) => r.date >= startKey && r.date <= endKey)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export function computeExpenseSummary(receipts: ReceiptRecord[]): ExpensePeriodSummary {
  let totalSpent = 0;
  let businessTotal = 0;
  let personalTotal = 0;
  let taxDeductibleTotal = 0;
  let taxDeductibleCount = 0;
  const byCategory = new Map<ReceiptCategory, { total: number; count: number }>();

  for (const r of receipts) {
    const amt = roundMoney(r.total);
    totalSpent += amt;
    if (r.isBusiness) businessTotal += amt;
    else personalTotal += amt;
    if (r.isTaxDeductible) {
      taxDeductibleTotal += amt;
      taxDeductibleCount += 1;
    }
    const existing = byCategory.get(r.category) ?? { total: 0, count: 0 };
    existing.total = roundMoney(existing.total + amt);
    existing.count += 1;
    byCategory.set(r.category, existing);
  }

  totalSpent = roundMoney(totalSpent);
  const categoryBreakdown: ExpenseCategoryBreakdownItem[] = Array.from(byCategory.entries())
    .map(([category, stats]) => ({
      category,
      total: stats.total,
      count: stats.count,
      percent: totalSpent > 0 ? Math.round((stats.total / totalSpent) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    totalSpent,
    receiptCount: receipts.length,
    businessTotal: roundMoney(businessTotal),
    personalTotal: roundMoney(personalTotal),
    taxDeductibleTotal: roundMoney(taxDeductibleTotal),
    taxDeductibleCount,
    categoryBreakdown,
  };
}

export function getUpcomingReceiptAlerts(
  receipts: ReceiptRecord[] | undefined,
  todayKey: string,
  maxDaysAhead = 45
): UpcomingReceiptAlert[] {
  if (!Array.isArray(receipts)) return [];
  const alerts: UpcomingReceiptAlert[] = [];
  for (const receipt of receipts) {
    for (const h of receipt.highlights) {
      if (!h.dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(h.dateIso)) continue;
      const daysUntil = diffDays(todayKey, h.dateIso);
      if (daysUntil >= 0 && daysUntil <= maxDaysAhead) {
        alerts.push({
          receiptId: receipt.id,
          merchant: receipt.merchant,
          highlight: h,
          dateIso: h.dateIso,
          daysUntil,
        });
      }
    }
  }
  return alerts.sort((a, b) => a.daysUntil - b.daysUntil);
}

export function matchesReceiptQuery(receipt: ReceiptRecord, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const haystackParts: string[] = [
    receipt.merchant,
    receipt.merchantLocation ?? '',
    receipt.summary,
    receipt.category,
    receipt.receiptType,
    receipt.date,
    receipt.paymentMethod ?? '',
    receipt.notes ?? '',
    receipt.rawText ?? '',
    String(receipt.total),
  ];

  for (const h of receipt.highlights) {
    haystackParts.push(h.label, h.value, h.actionLabel ?? '');
  }
  for (const item of receipt.items) {
    haystackParts.push(item.name, item.details ?? '');
  }

  const haystack = haystackParts.join(' ').toLowerCase();
  // Support multi-word AND matching (e.g. "usps sacramento")
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}

function makeHighlightId(prefix: string, idx: number): string {
  return `${prefix}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
}

function parseSlashDateToIso(raw: string): string | undefined {
  const m = raw.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (!m) return undefined;
  const month = Number.parseInt(m[1], 10);
  const day = Number.parseInt(m[2], 10);
  let year = Number.parseInt(m[3], 10);
  if (year < 100) year += 2000;
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Deterministic offline/local parser for pasted receipt text or fallback extraction
 * when Gemini Vision API is unavailable. Recognizes shipping tracking numbers,
 * delivery/return dates, insurance, policies, phones, URLs, totals, tax/tip, and line items.
 */
export function parseReceiptTextLocally(
  rawText: string,
  todayKey: string
): Omit<ReceiptRecord, 'id' | 'createdAt'> {
  const cleaned = rawText.replace(/\r/g, '').trim();
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const lower = cleaned.toLowerCase();

  // 1. Detect receipt type & category
  let receiptType: ReceiptType = 'general';
  let category: ReceiptCategory = 'Other';

  if (
    /usps|postal service|priority mail|ups store|fedex|tracking\s*(number|#)|postage/.test(lower)
  ) {
    receiptType = 'shipping';
    category = 'Shipping & Mail';
  } else if (/rx\s*#|prescription|pharmacy|copay|patient|cvs|walgreens|clinic|dental/.test(lower)) {
    receiptType = 'medical';
    category = 'Health & Medical';
  } else if (/gallon|unleaded|diesel|fuel|pump|odometer|oil change|parking|shell|chevron|exxon/.test(lower)) {
    receiptType = 'fuel_auto';
    category = 'Fuel & Auto';
  } else if (/tip|gratuity|server|table\s*#?|dine in|takeout|cafe|coffee|restaurant/.test(lower)) {
    receiptType = 'dining';
    category = 'Dining & Coffee';
  } else if (/hotel|check-in|check-out|airline|flight|boarding|uber|lyft|pnr|confirmation/.test(lower)) {
    receiptType = 'travel';
    category = 'Travel & Lodging';
  } else if (/grocery|produce|organic|trader joe|whole foods|kroger|safeway|market/.test(lower)) {
    receiptType = 'groceries';
    category = 'Groceries';
  } else if (/return|warranty|serial|exchange|target|walmart|costco|best buy|apple store|home depot/.test(lower)) {
    receiptType = 'retail';
    category = 'Shopping';
  } else if (/invoice|account\s*#|billing period|utility|electric|water|internet/.test(lower)) {
    receiptType = 'utilities';
    category = 'Bills & Utilities';
  } else if (/repair|dry clean|tailor|plumb|service|labor|pickup/.test(lower)) {
    receiptType = 'service';
    category = 'Home & Services';
  }

  // 2. Merchant name (first meaningful non-date line)
  let merchant =
    lines.find(
      (l) =>
        l.length >= 2 &&
        !/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(l) &&
        !/^receipt/i.test(l) &&
        !/^total/i.test(l)
    ) ?? 'Scanned Receipt';
  if (/united states/i.test(merchant) && lines[1] && /postal service/i.test(lines[1])) {
    merchant = 'United States Postal Service (USPS)';
  }
  merchant = merchant.slice(0, 80);

  // 3. Date & Time
  const dateMatch = cleaned.match(/\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/);
  const date = (dateMatch ? parseSlashDateToIso(dateMatch[1]) : undefined) ?? todayKey;
  const timeMatch = cleaned.match(/\b(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?)\b/);
  const time = timeMatch ? timeMatch[1].toUpperCase() : undefined;

  // 4. Totals (Grand Total / Total / Subtotal / Tax / Tip)
  const extractMoney = (pattern: RegExp): number | undefined => {
    const m = cleaned.match(pattern);
    if (!m) return undefined;
    const val = Number.parseFloat(m[1].replace(/,/g, ''));
    return Number.isFinite(val) ? roundMoney(val) : undefined;
  };

  const grandTotal =
    extractMoney(/grand\s*total[:\s]*\$?\s*([0-9,]+\.\d{2})/i) ??
    extractMoney(/(?:^|\n)\s*total[:\s]*\$?\s*([0-9,]+\.\d{2})/i) ??
    extractMoney(/amount\s*(?:due|paid|charged)[:\s]*\$?\s*([0-9,]+\.\d{2})/i);

  const subtotal = extractMoney(/sub\s*-?\s*total[:\s]*\$?\s*([0-9,]+\.\d{2})/i);
  const tax = extractMoney(/(?:sales\s*)?tax[:\s]*\$?\s*([0-9,]+\.\d{2})/i);
  const tip = extractMoney(/(?:tip|gratuity)[:\s]*\$?\s*([0-9,]+\.\d{2})/i);

  let total = grandTotal ?? 0;
  if (total === 0) {
    // Fallback: largest dollar amount on the receipt
    const allAmounts = Array.from(cleaned.matchAll(/\$\s*([0-9,]+\.\d{2})/g))
      .map((m) => Number.parseFloat(m[1].replace(/,/g, '')))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (allAmounts.length > 0) {
      total = roundMoney(Math.max(...allAmounts));
    }
  }

  // 5. Payment method
  let paymentMethod: string | undefined;
  const cashMatch = cleaned.match(/cash[:\s]*\$?\s*([0-9,]+\.\d{2})/i);
  const changeMatch = cleaned.match(/change[:\s]*-?\$?\s*([0-9,]+\.\d{2})/i);
  const cardMatch = cleaned.match(
    /(visa|mastercard|amex|discover|debit|credit|apple pay)[^\n]{0,20}?(\d{4})/i
  );
  if (cashMatch) {
    paymentMethod = changeMatch
      ? `Cash ($${cashMatch[1]} paid · $${changeMatch[1]} change)`
      : `Cash ($${cashMatch[1]})`;
  } else if (cardMatch) {
    paymentMethod = `${cardMatch[1]} •••• ${cardMatch[2]}`;
  }

  // 6. Adaptive Highlights
  const highlights: ReceiptHighlight[] = [];
  let hIdx = 0;

  // Tracking Number
  const trackingMatch =
    cleaned.match(/tracking\s*(?:numbers?|#)?[:\s\n]+([A-Z0-9][A-Z0-9 -]{11,34})/i) ??
    cleaned.match(/\b(9[2-5]\d{2}\s*\d{4}\s*\d{4}\s*\d{4}\s*\d{4}\s*\d{2})\b/) ??
    cleaned.match(/\b(1Z[0-9A-Z]{16})\b/i);
  if (trackingMatch) {
    const rawTracking = trackingMatch[1].replace(/\s+/g, ' ').trim();
    const carrier = buildCarrierTrackingUrl(rawTracking, merchant);
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Tracking Number',
      value: rawTracking,
      kind: 'tracking',
      importance: 'high',
      copyable: true,
      actionUrl: carrier?.url,
      actionLabel: carrier?.label ?? 'Track package',
    });
  }

  // Expected Delivery Date / Return Deadline / Pickup Date
  const deliveryMatch = cleaned.match(
    /expected\s*delivery\s*(?:date)?[:\s\n]+([A-Za-z]{3,9},?\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i
  );
  if (deliveryMatch) {
    const val = deliveryMatch[1].trim();
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Expected Delivery',
      value: val,
      kind: 'deadline',
      importance: 'high',
      dateIso: parseSlashDateToIso(val),
    });
  }

  const returnDateMatch = cleaned.match(
    /(?:return|exchange)\s*(?:by|before|deadline|until)[:\s]+([A-Za-z0-9, /.-]{6,24})/i
  );
  if (returnDateMatch) {
    const val = returnDateMatch[1].trim();
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Return Deadline',
      value: val,
      kind: 'deadline',
      importance: 'high',
      dateIso: parseSlashDateToIso(val),
    });
  }

  // Destination / City-State-ZIP
  const cityZipMatches = Array.from(
    cleaned.matchAll(/\b([A-Z][a-zA-Z .'-]{2,28},\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?)\b/g)
  ).map((m) => m[1].trim());
  let merchantLocation: string | undefined;
  if (cityZipMatches.length >= 2) {
    merchantLocation = cityZipMatches[0];
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Destination',
      value: cityZipMatches[1],
      kind: 'location',
      importance: 'high',
    });
  } else if (cityZipMatches.length === 1) {
    merchantLocation = cityZipMatches[0];
  }

  // Package Weight
  const weightMatch = cleaned.match(/weight[:\s]+([0-9.]+\s*lb\s*[0-9.]*\s*oz|[0-9.]+\s*(?:lb|lbs|oz|kg|g))/i);
  if (weightMatch) {
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Package Weight',
      value: weightMatch[1].trim(),
      kind: 'detail',
      importance: 'medium',
    });
  }

  // Insurance / Warranty
  const insuranceMatch =
    cleaned.match(/(up to \$[0-9,.]+[^\n]{0,30})/i) ??
    cleaned.match(/(insurance[^\n]{0,45})/i);
  const claimUrlMatch = cleaned.match(/(https?:\/\/[^\s]*claim[^\s]*)/i);
  if (insuranceMatch) {
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Insurance Coverage',
      value: insuranceMatch[1].trim(),
      kind: 'coverage',
      importance: 'high',
      actionUrl: getSafeActionUrl(claimUrlMatch?.[1]),
      actionLabel: claimUrlMatch ? 'File insurance claim' : undefined,
    });
  }

  const warrantyMatch = cleaned.match(/((?:\d+[- ]?(?:year|yr|month|mo|day)\s+)?warranty[^\n]{0,50})/i);
  if (warrantyMatch) {
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Warranty',
      value: warrantyMatch[1].trim(),
      kind: 'coverage',
      importance: 'high',
    });
  }

  // Return / Refund Policy
  const policyMatch = cleaned.match(
    /(all sales final[^\n.]*\.?|refunds? for [^\n.]*\.?|returns? accepted[^\n.]*\.?)/i
  );
  if (policyMatch) {
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Refund / Return Policy',
      value: policyMatch[1].trim(),
      kind: 'policy',
      importance: 'medium',
    });
  }

  // Fuel Gallons / Rate
  const fuelMatch = cleaned.match(/([0-9.]+\s*gal(?:lons?)?(?:\s*@\s*\$?[0-9.]+\/gal)?)/i);
  if (fuelMatch) {
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Fuel Volume',
      value: fuelMatch[1].trim(),
      kind: 'vehicle',
      importance: 'high',
    });
  }

  // Receipt / Order / Confirmation #
  const receiptNumMatch = cleaned.match(
    /(?:receipt|order|confirmation|invoice|rx)\s*(?:#|no\.?|number)?[:\s]+([A-Z0-9-]{4,32})/i
  );
  if (receiptNumMatch) {
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Receipt / Reference #',
      value: receiptNumMatch[1].trim(),
      kind: 'code',
      importance: 'info',
      copyable: true,
    });
  }

  // Support Phone
  const phoneMatch = cleaned.match(/\b(1?[-.\s]?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4})\b/);
  if (phoneMatch) {
    const cleanPhone = phoneMatch[1].trim();
    const digits = cleanPhone.replace(/\D/g, '');
    highlights.push({
      id: makeHighlightId('hl', hIdx++),
      label: 'Customer Service',
      value: cleanPhone,
      kind: 'phone',
      importance: 'info',
      actionUrl: `tel:${digits}`,
      actionLabel: 'Call',
      copyable: true,
    });
  }

  // 7. Basic line items extraction (lines with a dollar amount that aren't totals/cash/change)
  const items: ReceiptLineItem[] = [];
  for (const line of lines) {
    if (/^(grand\s*)?total|sub\s*-?total|tax|tip|cash|change|balance|visa|mastercard/i.test(line)) {
      continue;
    }
    const itemMatch = line.match(/^(.{2,48}?)\s+\$([0-9,]+\.\d{2})$/);
    if (itemMatch) {
      const name = itemMatch[1].replace(/\s+\d+$/, '').trim();
      const price = Number.parseFloat(itemMatch[2].replace(/,/g, ''));
      if (name && Number.isFinite(price)) {
        items.push({
          id: makeHighlightId('item', items.length),
          name,
          quantity: 1,
          total: roundMoney(price),
        });
      }
    }
  }

  // 8. Build concise plain-English summary
  const summaryParts: string[] = [];
  if (items.length > 0) {
    summaryParts.push(items[0].name + (items.length > 1 ? ` + ${items.length - 1} more` : ''));
  } else {
    summaryParts.push(getReceiptTypeMeta(receiptType).label);
  }
  const dest = highlights.find((h) => h.kind === 'location');
  const dl = highlights.find((h) => h.kind === 'deadline');
  const cov = highlights.find((h) => h.kind === 'coverage');
  if (dest) summaryParts.push(`to ${dest.value}`);
  if (dl) summaryParts.push(`${dl.label}: ${dl.value}`);
  if (cov) summaryParts.push(cov.value);

  return {
    merchant,
    merchantLocation,
    date,
    time,
    total,
    subtotal,
    tax,
    tip,
    paymentMethod,
    receiptType,
    category,
    summary: summaryParts.join(' · '),
    highlights,
    items,
    isBusiness: receiptType === 'shipping' || receiptType === 'fuel_auto' || receiptType === 'travel',
    isTaxDeductible: receiptType === 'shipping' || receiptType === 'medical',
    rawText: cleaned.slice(0, 4000),
    scanSource: 'local_parser',
  };
}

/**
 * Rich realistic example modeled on a real USPS Priority Mail receipt so users can
 * preview how adaptive receipt details (tracking, countdown, insurance, claim link,
 * refund policy, handwritten marks) look with one click.
 */
export function createSampleUspsReceipt(): Omit<ReceiptRecord, 'id' | 'createdAt'> {
  return {
    merchant: 'United States Postal Service (USPS)',
    merchantLocation: 'University · 4255 Campus Dr Ste A100, Irvine, CA 92616-9001',
    date: '2026-12-23',
    time: '03:33 PM',
    total: 12.4,
    paymentMethod: 'Cash ($20.00 paid · $7.60 change)',
    receiptType: 'shipping',
    category: 'Shipping & Mail',
    summary:
      'Priority Mail package to Sacramento, CA 95833 · Est. delivery Mon Dec 28 · Up to $100 insurance included',
    highlights: [
      {
        id: 'sample_tracking',
        label: 'Tracking Number',
        value: '9505 5146 9719 6357 2480 20',
        kind: 'tracking',
        importance: 'high',
        copyable: true,
        actionUrl: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9505514697196357248020',
        actionLabel: 'Track on USPS',
      },
      {
        id: 'sample_delivery',
        label: 'Expected Delivery',
        value: 'Mon, Dec 28, 2026',
        kind: 'deadline',
        importance: 'high',
        dateIso: '2026-12-28',
      },
      {
        id: 'sample_dest',
        label: 'Destination',
        value: 'Sacramento, CA 95833',
        kind: 'location',
        importance: 'high',
      },
      {
        id: 'sample_insurance',
        label: 'Insurance Coverage',
        value: 'Up to $100.00 included ($0.00)',
        kind: 'coverage',
        importance: 'high',
        actionUrl: 'https://www.usps.com/help/claims.htm',
        actionLabel: 'File claim',
      },
      {
        id: 'sample_weight',
        label: 'Package Weight',
        value: '0 lb 7.20 oz',
        kind: 'detail',
        importance: 'medium',
      },
      {
        id: 'sample_handwritten',
        label: 'Marked on Receipt',
        value: 'Checkmarks beside Expected Delivery Date & Tracking #; arrow pointing to QR code',
        kind: 'handwritten',
        importance: 'medium',
      },
      {
        id: 'sample_policy',
        label: 'Refund Policy',
        value: 'All sales final on stamps & postage; refunds for guaranteed services only',
        kind: 'policy',
        importance: 'info',
      },
      {
        id: 'sample_receipt_num',
        label: 'Receipt # & Clerk',
        value: '840-59260101-4-7851261-2 · UFN 053713-0253 · Clerk 18',
        kind: 'code',
        importance: 'info',
        copyable: true,
      },
      {
        id: 'sample_phone',
        label: 'USPS Customer Service',
        value: '1-800-275-8777 (1-800-ASK-USPS)',
        kind: 'phone',
        importance: 'info',
        actionUrl: 'tel:18002758777',
        actionLabel: 'Call USPS',
        copyable: true,
      },
    ],
    items: [
      {
        id: 'sample_item_1',
        name: 'Priority Mail®',
        quantity: 1,
        unitPrice: 12.4,
        total: 12.4,
        details: 'To Sacramento, CA 95833 · 0 lb 7.20 oz · Expected Mon 12/28/2026',
      },
      {
        id: 'sample_item_2',
        name: 'Insurance (Up to $100.00 included)',
        quantity: 1,
        unitPrice: 0,
        total: 0,
      },
    ],
    isBusiness: true,
    isTaxDeductible: true,
    notes: 'Sent package via USPS Priority Mail from Irvine University branch.',
    scanSource: 'ai',
  };
}
