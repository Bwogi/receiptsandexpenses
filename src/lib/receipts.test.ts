import { describe, expect, it } from 'vitest';
import {
  buildCarrierTrackingUrl,
  computeExpenseSummary,
  createSampleUspsReceipt,
  getDateCountdown,
  getSafeActionUrl,
  getUpcomingReceiptAlerts,
  matchesReceiptQuery,
  parseReceiptTextLocally,
} from './receipts';
import { buildReceiptsCsv } from './export';
import { normalizeAppData } from './storage';
import type { ReceiptRecord } from '../types';

const SAMPLE_USPS_OCR_TEXT = `UNITED STATES
POSTAL SERVICE.
UNIVERSITY
4255 CAMPUS DR STE A100
IRVINE, CA 92616-9001
12/23/2026 03:33 PM
TRACKING NUMBERS
9505 5146 9719 6357 2480 20
PURCHASE DETAILS
Priority Mail 1 $12.40
Sacramento, CA 95833
Weight: 0 lb 7.20 oz
Expected Delivery Date
Mon 12/28/2026
Tracking #:
9505 5146 9719 6357 2480 20
Insurance $0.00
Up to $100.00 included
Total $12.40
Grand Total: $12.40
Cash $20.00
Change -$7.60
TO FILE AN INSURANCE CLAIM
Visit https://www.usps.com/help/claims.htm
All sales final on stamps and postage.
Customer Service
1-800-275-8777
Receipt #: 840-59260101-4-7851261-2`;

describe('Smart Receipt Parsing & Adaptive Details', () => {
  it('extracts shipping-specific details from a real USPS Priority Mail receipt', () => {
    const parsed = parseReceiptTextLocally(SAMPLE_USPS_OCR_TEXT, '2026-12-23');

    expect(parsed.receiptType).toBe('shipping');
    expect(parsed.category).toBe('Shipping & Mail');
    expect(parsed.merchant).toContain('Postal Service');
    expect(parsed.date).toBe('2026-12-23');
    expect(parsed.time).toBe('03:33 PM');
    expect(parsed.total).toBe(12.4);
    expect(parsed.paymentMethod).toContain('Cash');

    const tracking = parsed.highlights.find((h) => h.kind === 'tracking');
    expect(tracking?.value).toBe('9505 5146 9719 6357 2480 20');
    expect(tracking?.actionUrl).toContain('tools.usps.com');

    const delivery = parsed.highlights.find((h) => h.kind === 'deadline');
    expect(delivery?.dateIso).toBe('2026-12-28');

    const destination = parsed.highlights.find((h) => h.kind === 'location');
    expect(destination?.value).toBe('Sacramento, CA 95833');

    const coverage = parsed.highlights.find((h) => h.kind === 'coverage');
    expect(coverage?.value).toContain('$100.00');
    expect(coverage?.actionUrl).toBe('https://www.usps.com/help/claims.htm');

    const phone = parsed.highlights.find((h) => h.kind === 'phone');
    expect(phone?.actionUrl).toBe('tel:18002758777');
  });

  it('adapts to fuel receipts with gallons and auto category', () => {
    const fuelText = `SHELL SERVICE STATION
12/20/2026 08:15 AM
Unleaded 11.45 gal @ $4.29/gal
Total: $49.12
Visa 4242`;
    const parsed = parseReceiptTextLocally(fuelText, '2026-12-23');
    expect(parsed.receiptType).toBe('fuel_auto');
    expect(parsed.category).toBe('Fuel & Auto');
    expect(parsed.total).toBe(49.12);
    expect(parsed.paymentMethod).toContain('4242');
    expect(parsed.highlights.some((h) => h.kind === 'vehicle')).toBe(true);
  });

  it('blocks unsafe URLs while allowing safe https/tel links', () => {
    expect(getSafeActionUrl('javascript:alert(1)')).toBeUndefined();
    expect(getSafeActionUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(getSafeActionUrl('https://www.usps.com/help/claims.htm')).toBe(
      'https://www.usps.com/help/claims.htm'
    );
    expect(getSafeActionUrl('tel:18002758777')).toBe('tel:18002758777');
  });

  it('builds carrier tracking links for USPS and UPS', () => {
    expect(buildCarrierTrackingUrl('9505 5146 9719 6357 2480 20', 'USPS')?.url).toContain(
      '9505514697196357248020'
    );
    expect(buildCarrierTrackingUrl('1Z999AA10123456784')?.url).toContain('ups.com/track');
  });

  it('computes accurate countdowns and upcoming receipt alerts', () => {
    expect(getDateCountdown('2026-12-28', '2026-12-23')).toEqual({
      label: 'In 5 days',
      daysUntil: 5,
      tone: 'urgent',
    });
    expect(getDateCountdown('2026-12-23', '2026-12-23')?.label).toBe('Today');

    const sample: ReceiptRecord = {
      ...createSampleUspsReceipt(),
      id: 'rec_1',
      createdAt: '2026-12-23T16:00:00Z',
    };
    const alerts = getUpcomingReceiptAlerts([sample], '2026-12-23');
    expect(alerts).toHaveLength(1);
    expect(alerts[0].dateIso).toBe('2026-12-28');
    expect(alerts[0].daysUntil).toBe(5);
  });

  it('matches universal search across tracking numbers, destinations, and policies', () => {
    const sample: ReceiptRecord = {
      ...createSampleUspsReceipt(),
      id: 'rec_1',
      createdAt: '2026-12-23T16:00:00Z',
    };
    expect(matchesReceiptQuery(sample, '9505 5146')).toBe(true);
    expect(matchesReceiptQuery(sample, 'sacramento insurance')).toBe(true);
    expect(matchesReceiptQuery(sample, 'clerk 18')).toBe(true);
    expect(matchesReceiptQuery(sample, 'dentist')).toBe(false);
  });

  it('aggregates expense totals, tax-deductible amounts, and CSV export cleanly', () => {
    const sample: ReceiptRecord = {
      ...createSampleUspsReceipt(),
      id: 'rec_1',
      createdAt: '2026-12-23T16:00:00Z',
    };
    const summary = computeExpenseSummary([sample]);
    expect(summary.totalSpent).toBe(12.4);
    expect(summary.taxDeductibleTotal).toBe(12.4);
    expect(summary.categoryBreakdown[0]?.category).toBe('Shipping & Mail');

    const csv = buildReceiptsCsv([sample]);
    expect(csv).toContain('9505 5146 9719 6357 2480 20');
    expect(csv).toContain('Sacramento, CA 95833');

    // Storage normalization preserves receipts and sanitizes unsafe action URLs
    const normalized = normalizeAppData({
      receipts: [
        {
          ...sample,
          highlights: [
            ...sample.highlights,
            {
              id: 'bad',
              label: 'Bad Link',
              value: 'Test',
              kind: 'url',
              importance: 'info',
              actionUrl: 'javascript:evil()',
            },
          ],
        },
      ],
    });
    expect(normalized.receipts).toHaveLength(1);
    const badHl = normalized.receipts?.[0].highlights.find((h) => h.id === 'bad');
    expect(badHl?.actionUrl).toBeUndefined();
  });
});
