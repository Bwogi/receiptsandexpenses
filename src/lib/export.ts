import type { AppData, DaySummary, MonthSummary, ReceiptRecord, WeekSummary } from '../types';
import { formatCurrency, formatWeekRange, WEEKDAY_NAMES_SHORT } from './dates';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function daysToCsvRows(days: DaySummary[]): string[] {
  const header = [
    'Date',
    'Day',
    'Day Type',
    'Target',
    'Earned',
    'Unmade Balance (Shortfall)',
    'Surplus',
    'Net',
    'Status',
    'Notes',
  ].join(',');

  const rows = days.map((d) => {
    const notes = d.entries
      .map((e) => (e.note ? `${e.note} (${e.amount})` : String(e.amount)))
      .join(' | ');
    return [
      d.date,
      WEEKDAY_NAMES_SHORT[d.weekday],
      d.isRestDay ? 'Rest Day' : d.isExcusedDay ? 'Excused Off' : 'Workday',
      d.target.toFixed(2),
      d.earned.toFixed(2),
      d.shortfall.toFixed(2),
      d.surplus.toFixed(2),
      d.netDelta.toFixed(2),
      d.status,
      notes,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [header, ...rows];
}

export function buildWeekReportCsv(week: WeekSummary): string {
  const rows = daysToCsvRows(week.days);
  rows.push('');
  rows.push(
    [
      'WEEK TOTAL',
      '',
      `${week.workdaysTotal} workdays`,
      week.weeklyTarget.toFixed(2),
      week.totalEarned.toFixed(2),
      week.grossShortfall.toFixed(2),
      week.totalSurplus.toFixed(2),
      week.netBalanceToDate.toFixed(2),
      `${week.daysHit}/${week.workdaysTotal} hit`,
      '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return rows.join('\n');
}

export function buildMonthReportCsv(month: MonthSummary): string {
  const rows = daysToCsvRows(month.days);
  rows.push('');
  rows.push(
    [
      'MONTH TOTAL',
      '',
      `${month.workdaysTotal} workdays`,
      month.monthlyTarget.toFixed(2),
      month.totalEarned.toFixed(2),
      month.grossShortfall.toFixed(2),
      month.totalSurplus.toFixed(2),
      month.netBalanceToDate.toFixed(2),
      `${month.daysHit} hit / ${month.daysShortfall} missed (${month.hitRate}%)`,
      '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return rows.join('\n');
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupJson(data: AppData): void {
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(
    `receiptzy-backup-${stamp}.json`,
    JSON.stringify(data, null, 2),
    'application/json;charset=utf-8'
  );
}

export function buildReceiptsCsv(receipts: ReceiptRecord[]): string {
  const header = [
    'Date',
    'Time',
    'Merchant',
    'Location',
    'Type',
    'Category',
    'Total',
    'Subtotal',
    'Tax',
    'Tip',
    'Payment Method',
    'Business',
    'Tax Deductible',
    'Summary',
    'Important Details',
    'Items',
    'Notes',
  ].join(',');

  const rows = receipts.map((r) => {
    const detailsText = r.highlights.map((h) => `${h.label}: ${h.value}`).join(' | ');
    const itemsText = r.items
      .map((it) =>
        typeof it.total === 'number' ? `${it.name} (${it.total.toFixed(2)})` : it.name
      )
      .join(' | ');
    return [
      r.date,
      r.time ?? '',
      r.merchant,
      r.merchantLocation ?? '',
      r.receiptType,
      r.category,
      r.total.toFixed(2),
      r.subtotal !== undefined ? r.subtotal.toFixed(2) : '',
      r.tax !== undefined ? r.tax.toFixed(2) : '',
      r.tip !== undefined ? r.tip.toFixed(2) : '',
      r.paymentMethod ?? '',
      r.isBusiness ? 'Yes' : 'No',
      r.isTaxDeductible ? 'Yes' : 'No',
      r.summary,
      detailsText,
      itemsText,
      r.notes ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [header, ...rows].join('\n');
}

export function buildWeekTextSummary(
  week: WeekSummary,
  currency: string,
  expensesTotal = 0
): string {
  const lines = [
    `Receiptzy — Weekly Summary (${formatWeekRange(week.weekStartKey)})`,
    `• Earned: ${formatCurrency(week.totalEarned, currency)} / ${formatCurrency(week.weeklyTarget, currency)} (${week.daysHit}/${week.workdaysTotal} workdays hit)`,
    `• Unmade Daily Balances: ${week.grossShortfall > 0 ? `-${formatCurrency(week.grossShortfall, currency)}` : formatCurrency(0, currency)}`,
    `• Extra Surplus: +${formatCurrency(week.totalSurplus, currency)}`,
    `• Net Balance: ${formatCurrency(week.netBalanceToDate, currency, true)}`,
  ];
  if (expensesTotal > 0) {
    const takeHome = Math.round((week.totalEarned - expensesTotal) * 100) / 100;
    lines.push(
      `• Expenses Captured: -${formatCurrency(expensesTotal, currency)} (Net Take-Home: ${formatCurrency(takeHome, currency, true)})`
    );
  }
  if (week.remainingForWeeklyGoal > 0 && week.remainingWorkdays > 0) {
    lines.push(
      `• Pace Needed: ${formatCurrency(week.requiredDailyPace, currency)}/day across ${week.remainingWorkdays} remaining ${week.remainingWorkdays === 1 ? 'workday' : 'workdays'}`
    );
  }
  return lines.join('\n');
}

export function buildMonthTextSummary(
  month: MonthSummary,
  currency: string,
  expensesTotal = 0
): string {
  const lines = [
    `Receiptzy — Monthly Summary (${month.label})`,
    `• Earned: ${formatCurrency(month.totalEarned, currency)} / ${formatCurrency(month.monthlyTarget, currency)} (${month.hitRate}% hit rate)`,
    `• Unmade Daily Balances: ${month.grossShortfall > 0 ? `-${formatCurrency(month.grossShortfall, currency)}` : formatCurrency(0, currency)} (${month.daysShortfall} missed ${month.daysShortfall === 1 ? 'day' : 'days'})`,
    `• Extra Surplus: +${formatCurrency(month.totalSurplus, currency)}`,
    `• Net Balance: ${formatCurrency(month.netBalanceToDate, currency, true)}`,
  ];
  if (expensesTotal > 0) {
    const takeHome = Math.round((month.totalEarned - expensesTotal) * 100) / 100;
    lines.push(
      `• Expenses Captured: -${formatCurrency(expensesTotal, currency)} (Net Take-Home: ${formatCurrency(takeHome, currency, true)})`
    );
  }
  return lines.join('\n');
}
