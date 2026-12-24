import type {
  AppData,
  ReceiptCategory,
  ReceiptHighlight,
  ReceiptHighlightKind,
  ReceiptLineItem,
  ReceiptRecord,
  ReceiptType,
  Weekday,
} from '../types';
import { createInitialAppData, DEFAULT_SETTINGS, normalizeRestDays, roundMoney } from './calculator';
import { getSafeActionUrl } from './receipts';

const STORAGE_KEY = 'more2day:data:v1';
const LEGACY_RECEIPTZY_KEY = 'receiptzy:data:v1';
const LEGACY_STORAGE_KEY = 'income-stabilizer:data:v1';

const VALID_RECEIPT_TYPES = new Set<ReceiptType>([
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

const VALID_RECEIPT_CATEGORIES = new Set<ReceiptCategory>([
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

const VALID_HIGHLIGHT_KINDS = new Set<ReceiptHighlightKind>([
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

export function normalizeReceipts(raw: unknown): ReceiptRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: ReceiptRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<ReceiptRecord>;
    if (typeof r.id !== 'string' || !r.id.trim()) continue;
    if (typeof r.merchant !== 'string' || !r.merchant.trim()) continue;
    if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) continue;
    const total =
      typeof r.total === 'number' && Number.isFinite(r.total) && r.total >= 0
        ? roundMoney(r.total)
        : 0;

    const receiptType: ReceiptType =
      typeof r.receiptType === 'string' && VALID_RECEIPT_TYPES.has(r.receiptType as ReceiptType)
        ? (r.receiptType as ReceiptType)
        : 'general';

    const category: ReceiptCategory =
      typeof r.category === 'string' && VALID_RECEIPT_CATEGORIES.has(r.category as ReceiptCategory)
        ? (r.category as ReceiptCategory)
        : 'Other';

    const highlights: ReceiptHighlight[] = Array.isArray(r.highlights)
      ? r.highlights
          .filter(
            (h): h is ReceiptHighlight =>
              Boolean(h) &&
              typeof h === 'object' &&
              typeof h.label === 'string' &&
              h.label.trim().length > 0 &&
              typeof h.value === 'string' &&
              h.value.trim().length > 0
          )
          .map((h, idx) => ({
            id: typeof h.id === 'string' && h.id ? h.id : `hl_${idx}`,
            label: h.label.trim().slice(0, 80),
            value: h.value.trim().slice(0, 280),
            kind: VALID_HIGHLIGHT_KINDS.has(h.kind) ? h.kind : 'detail',
            importance:
              h.importance === 'high' || h.importance === 'medium' || h.importance === 'info'
                ? h.importance
                : 'medium',
            actionUrl: getSafeActionUrl(h.actionUrl),
            actionLabel:
              typeof h.actionLabel === 'string' && h.actionLabel.trim()
                ? h.actionLabel.trim().slice(0, 40)
                : undefined,
            dateIso:
              typeof h.dateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.dateIso)
                ? h.dateIso
                : undefined,
            copyable: Boolean(h.copyable),
          }))
      : [];

    const items: ReceiptLineItem[] = Array.isArray(r.items)
      ? r.items
          .filter(
            (it): it is ReceiptLineItem =>
              Boolean(it) &&
              typeof it === 'object' &&
              typeof it.name === 'string' &&
              it.name.trim().length > 0
          )
          .map((it, idx) => ({
            id: typeof it.id === 'string' && it.id ? it.id : `it_${idx}`,
            name: it.name.trim().slice(0, 120),
            quantity:
              typeof it.quantity === 'number' && Number.isFinite(it.quantity) && it.quantity > 0
                ? it.quantity
                : undefined,
            unitPrice:
              typeof it.unitPrice === 'number' && Number.isFinite(it.unitPrice)
                ? roundMoney(it.unitPrice)
                : undefined,
            total:
              typeof it.total === 'number' && Number.isFinite(it.total)
                ? roundMoney(it.total)
                : undefined,
            details:
              typeof it.details === 'string' && it.details.trim()
                ? it.details.trim().slice(0, 240)
                : undefined,
          }))
      : [];

    out.push({
      id: r.id.trim(),
      merchant: r.merchant.trim().slice(0, 100),
      merchantLocation:
        typeof r.merchantLocation === 'string' && r.merchantLocation.trim()
          ? r.merchantLocation.trim().slice(0, 180)
          : undefined,
      date: r.date,
      time: typeof r.time === 'string' && r.time.trim() ? r.time.trim().slice(0, 24) : undefined,
      total,
      subtotal:
        typeof r.subtotal === 'number' && Number.isFinite(r.subtotal)
          ? roundMoney(r.subtotal)
          : undefined,
      tax: typeof r.tax === 'number' && Number.isFinite(r.tax) ? roundMoney(r.tax) : undefined,
      tip: typeof r.tip === 'number' && Number.isFinite(r.tip) ? roundMoney(r.tip) : undefined,
      currency:
        typeof r.currency === 'string' && r.currency.trim() ? r.currency.trim().slice(0, 8) : undefined,
      paymentMethod:
        typeof r.paymentMethod === 'string' && r.paymentMethod.trim()
          ? r.paymentMethod.trim().slice(0, 100)
          : undefined,
      receiptType,
      category,
      summary:
        typeof r.summary === 'string' && r.summary.trim()
          ? r.summary.trim().slice(0, 280)
          : `${r.merchant.trim()} receipt`,
      highlights,
      items,
      isBusiness: Boolean(r.isBusiness),
      isTaxDeductible: Boolean(r.isTaxDeductible),
      hasImage: Boolean(r.hasImage),
      notes: typeof r.notes === 'string' && r.notes.trim() ? r.notes.trim().slice(0, 800) : undefined,
      rawText:
        typeof r.rawText === 'string' && r.rawText.trim() ? r.rawText.trim().slice(0, 4000) : undefined,
      scanSource:
        r.scanSource === 'ai' || r.scanSource === 'local_parser' || r.scanSource === 'manual'
          ? r.scanSource
          : 'manual',
      createdAt:
        typeof r.createdAt === 'string' && r.createdAt ? r.createdAt : new Date().toISOString(),
      updatedAt: typeof r.updatedAt === 'string' && r.updatedAt ? r.updatedAt : undefined,
    });
  }
  return out.sort(
    (a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')
  );
}

export function loadAppData(): AppData {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem(LEGACY_RECEIPTZY_KEY) ??
      localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createInitialAppData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return normalizeAppData(parsed);
  } catch {
    return createInitialAppData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function normalizeAppData(input: Partial<AppData> | null | undefined): AppData {
  if (!input || typeof input !== 'object') {
    return createInitialAppData();
  }
  const rawWorkdays =
    typeof input.settings?.workdaysPerWeek === 'number' &&
    input.settings.workdaysPerWeek >= 1 &&
    input.settings.workdaysPerWeek <= 7
      ? Math.round(input.settings.workdaysPerWeek)
      : DEFAULT_SETTINGS.workdaysPerWeek;
  const rawLegacyRestDay =
    typeof input.settings?.defaultRestDay === 'number' &&
    input.settings.defaultRestDay >= 0 &&
    input.settings.defaultRestDay <= 6
      ? (Math.round(input.settings.defaultRestDay) as Weekday)
      : DEFAULT_SETTINGS.defaultRestDay;
  const defaultRestDays = normalizeRestDays(
    input.settings?.defaultRestDays,
    rawLegacyRestDay,
    rawWorkdays
  );

  const settings = {
    ...DEFAULT_SETTINGS,
    ...(input.settings ?? {}),
    dailyMinimum:
      typeof input.settings?.dailyMinimum === 'number' && input.settings.dailyMinimum > 0
        ? input.settings.dailyMinimum
        : DEFAULT_SETTINGS.dailyMinimum,
    defaultRestDays,
    defaultRestDay: defaultRestDays[0] ?? DEFAULT_SETTINGS.defaultRestDay,
    workdaysPerWeek: 7 - defaultRestDays.length,
  };

  const days =
    input.days && typeof input.days === 'object' ? input.days : {};
  const rawOverrides =
    input.weekRestDayOverrides && typeof input.weekRestDayOverrides === 'object'
      ? input.weekRestDayOverrides
      : {};
  const weekRestDayOverrides: Record<string, string | string[]> = {};
  for (const [weekKey, val] of Object.entries(rawOverrides)) {
    if (typeof val === 'string') {
      weekRestDayOverrides[weekKey] = val;
    } else if (Array.isArray(val)) {
      weekRestDayOverrides[weekKey] = Array.from(
        new Set(val.filter((d): d is string => typeof d === 'string'))
      );
    }
  }
  const targetHistory = Array.isArray(input.targetHistory)
    ? input.targetHistory
        .filter(
          (entry) =>
            entry &&
            typeof entry.effectiveFrom === 'string' &&
            typeof entry.dailyMinimum === 'number' &&
            entry.dailyMinimum > 0
        )
        .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
    : [];
  const excusedDates = Array.isArray(input.excusedDates)
    ? Array.from(new Set(input.excusedDates.filter((d): d is string => typeof d === 'string')))
    : [];
  const rawDayTargetOverrides =
    input.dayTargetOverrides && typeof input.dayTargetOverrides === 'object'
      ? input.dayTargetOverrides
      : {};
  const dayTargetOverrides: Record<string, number> = {};
  for (const [dateKey, amount] of Object.entries(rawDayTargetOverrides)) {
    if (typeof amount === 'number' && Number.isFinite(amount) && amount > 0) {
      dayTargetOverrides[dateKey] = amount;
    }
  }
  // Automatically purge any legacy demo/sample data saved from earlier versions
  if ((input as { isSampleData?: boolean }).isSampleData === true) {
    return createInitialAppData({
      ...settings,
      userName: typeof input.settings?.userName === 'string' ? input.settings.userName : '',
      onboardingCompleted: false,
    });
  }

  const hasLoggedEntries = Object.values(days).some(
    (d) => Array.isArray(d?.entries) && d.entries.length > 0
  );
  const receipts = normalizeReceipts(input.receipts);
  const hasAnyLoggedData = hasLoggedEntries || receipts.length > 0;
  const cleanTargetHistory =
    hasLoggedEntries &&
    targetHistory.length > 0 &&
    targetHistory[targetHistory.length - 1].dailyMinimum === settings.dailyMinimum
      ? targetHistory
      : [];

  return {
    version: 1,
    settings: {
      ...settings,
      userName: typeof input.settings?.userName === 'string' ? input.settings.userName : '',
      onboardingCompleted:
        typeof input.settings?.onboardingCompleted === 'boolean'
          ? input.settings.onboardingCompleted
          : hasAnyLoggedData,
    },
    days,
    receipts,
    weekRestDayOverrides,
    targetHistory: cleanTargetHistory,
    dayTargetOverrides,
    excusedDates,
    dismissedCheckInDate:
      typeof input.dismissedCheckInDate === 'string' ? input.dismissedCheckInDate : undefined,
  };
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `entry_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
