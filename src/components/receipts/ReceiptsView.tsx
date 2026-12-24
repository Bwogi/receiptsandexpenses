import { useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarClock,
  Camera,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Plus,
  Receipt,
  Scale,
  Search,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import type { AppData, ReceiptRecord, ReceiptType } from '../../types';
import { addDays, formatCurrency, formatShortDate, parseDateKey } from '../../lib/dates';
import { buildReceiptsCsv, triggerDownload } from '../../lib/export';
import {
  computeExpenseSummary,
  getDateCountdown,
  getReceiptTypeMeta,
  getUpcomingReceiptAlerts,
  matchesReceiptQuery,
  RECEIPT_TYPES,
} from '../../lib/receipts';
import { KpiCard } from '../ui/KpiCard';
import { ReceiptDetailModal } from './ReceiptDetailModal';
import { ReceiptHighlightChip } from './ReceiptHighlightChip';

interface ReceiptsViewProps {
  data: AppData;
  todayKey: string;
  onOpenScan: (mode?: 'capture' | 'sample' | 'manual') => void;
  onEditReceipt: (receipt: ReceiptRecord) => void;
  onDeleteReceipt: (receiptId: string) => void;
  onNotify: (message: string) => void;
}

type PeriodFilter = 'month' | '30d' | 'year' | 'all';
type TypeFilter = 'all' | 'upcoming' | 'deductible' | ReceiptType;

export function ReceiptsView({
  data,
  todayKey,
  onOpenScan,
  onEditReceipt,
  onDeleteReceipt,
  onNotify,
}: ReceiptsViewProps) {
  const { currencySymbol: cur } = data.settings;
  const receipts = data.receipts ?? [];

  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);

  const selectedReceipt = useMemo(
    () => receipts.find((r) => r.id === selectedReceiptId) ?? null,
    [receipts, selectedReceiptId]
  );

  const { startKey, periodLabel } = useMemo(() => {
    const dt = parseDateKey(todayKey);
    if (period === 'month') {
      const mStart = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`;
      return { startKey: mStart, periodLabel: 'This Month' };
    }
    if (period === '30d') {
      return { startKey: addDays(todayKey, -29), periodLabel: 'Last 30 Days' };
    }
    if (period === 'year') {
      return { startKey: `${dt.getFullYear()}-01-01`, periodLabel: String(dt.getFullYear()) };
    }
    return { startKey: '', periodLabel: 'All Time' };
  }, [period, todayKey]);

  const periodReceipts = useMemo(() => {
    if (!startKey) return receipts;
    return receipts.filter((r) => r.date >= startKey);
  }, [receipts, startKey]);

  const periodIncome = useMemo(() => {
    let total = 0;
    for (const [dateKey, day] of Object.entries(data.days)) {
      if (startKey && dateKey < startKey) continue;
      for (const entry of day.entries ?? []) {
        total += entry.amount;
      }
    }
    return Math.round(total * 100) / 100;
  }, [data.days, startKey]);

  const expenseSummary = useMemo(
    () => computeExpenseSummary(periodReceipts),
    [periodReceipts]
  );

  const upcomingAlerts = useMemo(
    () => getUpcomingReceiptAlerts(receipts, todayKey, 60),
    [receipts, todayKey]
  );

  const upcomingReceiptIds = useMemo(
    () => new Set(upcomingAlerts.map((a) => a.receiptId)),
    [upcomingAlerts]
  );

  const filteredReceipts = useMemo(() => {
    const base = searchQuery.trim() ? receipts : periodReceipts;
    return base.filter((r) => {
      if (typeFilter === 'upcoming' && !upcomingReceiptIds.has(r.id)) return false;
      if (typeFilter === 'deductible' && !r.isTaxDeductible) return false;
      if (
        typeFilter !== 'all' &&
        typeFilter !== 'upcoming' &&
        typeFilter !== 'deductible' &&
        r.receiptType !== typeFilter
      ) {
        return false;
      }
      return matchesReceiptQuery(r, searchQuery);
    });
  }, [receipts, periodReceipts, searchQuery, typeFilter, upcomingReceiptIds]);

  const netTakeHome = Math.round((periodIncome - expenseSummary.totalSpent) * 100) / 100;

  function handleExportCsv() {
    const csv = buildReceiptsCsv(filteredReceipts);
    triggerDownload(`receiptzy-receipts-${todayKey}.csv`, csv, 'text/csv;charset=utf-8');
    onNotify(`Exported ${filteredReceipts.length} receipt${filteredReceipts.length === 1 ? '' : 's'} to CSV`);
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#155E63] dark:text-[#8CE3CB]">
            Smart Receipts &amp; Expenses Vault
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#161B2E] sm:text-[30px] dark:text-[#F2F5FA]">
            Receipts &amp; Expenses
          </h1>
          <p className="mt-1 text-xs text-[#64708A] sm:text-sm dark:text-[#8E9AB2]">
            Every receipt is different — we save the total plus tracking numbers, delivery dates,
            warranties, policies &amp; notes.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {receipts.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-[#161B2E] shadow-xs transition hover:bg-slate-50 dark:border-[#2A3248] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#1F2537]"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenScan('capture')}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
          >
            <Camera className="h-4 w-4 shrink-0" />
            Scan receipt
          </button>
        </div>
      </div>

      {/* Period Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-slate-200/80 bg-white p-1 dark:border-[#262E43] dark:bg-[#171C2B]">
          {(
            [
              { key: 'month', label: 'This Month' },
              { key: '30d', label: '30 Days' },
              { key: 'year', label: 'This Year' },
              { key: 'all', label: 'All Time' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setPeriod(tab.key)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                period === tab.key
                  ? 'bg-[#1E2438] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                  : 'text-[#64708A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Signature Pastel KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          tone="sand"
          icon={<Wallet className="h-3.5 w-3.5" />}
          label={`Spent (${periodLabel})`}
          value={formatCurrency(expenseSummary.totalSpent, cur)}
          footer={`${expenseSummary.receiptCount} ${
            expenseSummary.receiptCount === 1 ? 'receipt' : 'receipts'
          } captured`}
        />

        <KpiCard
          tone="aqua"
          icon={<CalendarClock className="h-3.5 w-3.5" />}
          label="Upcoming dates"
          value={String(upcomingAlerts.length)}
          valueSuffix={upcomingAlerts.length === 1 ? 'active' : 'active'}
          footer={
            upcomingAlerts.length > 0
              ? `Next: ${upcomingAlerts[0].merchant} (${
                  getDateCountdown(upcomingAlerts[0].dateIso, todayKey)?.label ??
                  upcomingAlerts[0].dateIso
                })`
              : 'Delivery, return & pickup reminders'
          }
        />

        <KpiCard
          tone="periwinkle"
          icon={<Briefcase className="h-3.5 w-3.5" />}
          label="Tax-deductible"
          value={formatCurrency(expenseSummary.taxDeductibleTotal, cur)}
          footer={`${expenseSummary.taxDeductibleCount} flagged for tax / FSA-HSA`}
        />

        <KpiCard
          tone="sage"
          icon={<Scale className="h-3.5 w-3.5" />}
          label={`Net take-home (${periodLabel})`}
          value={formatCurrency(netTakeHome, cur, true)}
          valueTone={netTakeHome >= 0 ? 'positive' : 'negative'}
          footer={`Income ${formatCurrency(periodIncome, cur)} − Spent ${formatCurrency(expenseSummary.totalSpent, cur)}`}
        />
      </section>

      {/* Upcoming Dates & Deadlines Strip */}
      {upcomingAlerts.length > 0 && (
        <section className="surface-card rounded-[24px] border border-[#F1D89F]/80 bg-[#FEF9EC] p-4 sm:p-5 dark:border-[#52452E] dark:bg-[#2A2318]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#8A5300] dark:text-[#F7CE76]">
              <CalendarClock className="h-4 w-4 shrink-0" />
              Upcoming Delivery, Return &amp; Pickup Dates
            </h2>
            <span className="text-xs font-semibold text-[#8A5300]/80 dark:text-[#F7CE76]/80">
              Tap to view receipt
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {upcomingAlerts.slice(0, 6).map((alert) => {
              const countdown = getDateCountdown(alert.dateIso, todayKey);
              return (
                <button
                  key={`${alert.receiptId}_${alert.highlight.id}`}
                  type="button"
                  onClick={() => setSelectedReceiptId(alert.receiptId)}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[#F1D89F]/80 bg-white/90 px-3.5 py-2.5 text-left transition hover:bg-white dark:border-[#52452E] dark:bg-[#1A1D29] dark:hover:bg-[#222738]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                      {alert.merchant}
                    </p>
                    <p className="truncate text-[11px] text-[#64708A] dark:text-[#98A4BC]">
                      {alert.highlight.label}: {alert.highlight.value}
                    </p>
                  </div>
                  {countdown && (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        countdown.tone === 'today' || countdown.tone === 'urgent'
                          ? 'bg-amber-600 text-white dark:bg-amber-400 dark:text-[#141926]'
                          : 'bg-[#155E63] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                      }`}
                    >
                      {countdown.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Adaptive Filter Bar */}
      {receipts.length > 0 && (
        <section className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#7B879E]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search anything on any receipt: merchant, tracking #, city, warranty, item, note…"
              className="h-12 w-full rounded-2xl border border-slate-200/90 bg-white pl-11 pr-10 text-sm text-[#161B2E] shadow-2xs outline-none transition placeholder:text-[#8B97AE] focus:border-[#1E2438] dark:border-[#262E43] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:placeholder:text-[#6E7A94] dark:focus:border-[#8CE3CB]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-3 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#7B879E] hover:bg-slate-100 dark:hover:bg-[#1F2537]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: 'All' },
                ...(upcomingAlerts.length > 0
                  ? [{ key: 'upcoming' as const, label: `Upcoming (${upcomingAlerts.length})` }]
                  : []),
                { key: 'deductible', label: 'Tax-Deductible' },
                ...RECEIPT_TYPES.filter((t) =>
                  receipts.some((r) => r.receiptType === t.value)
                ).map((t) => ({ key: t.value, label: t.shortLabel })),
              ] as Array<{ key: TypeFilter; label: string }>
            ).map((chip) => {
              const active = typeFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setTypeFilter(chip.key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#1B7A7E] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                      : 'border border-slate-200/80 bg-white text-[#4C5870] hover:bg-slate-50 dark:border-[#262E43] dark:bg-[#171C2B] dark:text-[#A0ADC6] dark:hover:bg-[#1F2537]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Empty State OR Receipt Cards */}
      {receipts.length === 0 ? (
        <section className="surface-card rounded-[28px] border border-slate-200/80 bg-white px-6 py-10 text-center sm:px-10 sm:py-12 dark:border-[#262E43] dark:bg-[#171C2B]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E9F8F8] text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
            <Receipt className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-[#161B2E] dark:text-[#F2F5FA]">
            Your smarter receipt vault starts here
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#64708A] dark:text-[#8E9AB2]">
            Most apps only save a merchant and dollar amount. Snap any receipt — USPS shipping,
            store purchase, pharmacy, gas, dining — and we automatically highlight the details
            you&apos;ll actually need later: tracking numbers, delivery &amp; return countdowns,
            insurance claims, warranties, and handwritten marks.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenScan('capture')}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1E2438] px-5 text-sm font-semibold text-white shadow-md transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
            >
              <Camera className="h-4 w-4" />
              Scan or upload receipt
            </button>
            <button
              type="button"
              onClick={() => onOpenScan('sample')}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[#B4E4E5] bg-[#E9F8F8]/70 px-5 text-sm font-semibold text-[#155E63] transition hover:bg-[#E9F8F8] dark:border-[#274B52] dark:bg-[#193338]/70 dark:text-[#8CE3CB]"
            >
              <Sparkles className="h-4 w-4" />
              Preview USPS example
            </button>
            <button
              type="button"
              onClick={() => onOpenScan('manual')}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200/90 bg-white px-4 text-sm font-semibold text-[#39455E] transition hover:bg-slate-50 dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1]"
            >
              <Plus className="h-4 w-4" />
              Add manually
            </button>
          </div>
        </section>
      ) : filteredReceipts.length === 0 ? (
        <div className="surface-card rounded-[24px] border border-slate-200/80 bg-white px-6 py-10 text-center dark:border-[#262E43] dark:bg-[#171C2B]">
          <p className="text-sm font-bold text-[#161B2E] dark:text-[#F2F5FA]">
            No receipts match that filter
          </p>
          <p className="mt-1 text-xs text-[#64708A] dark:text-[#8E9AB2]">
            Try clearing your search or switching to All Time.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setTypeFilter('all');
              setPeriod('all');
            }}
            className="mt-4 inline-flex h-9 items-center rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white dark:bg-[#8CE3CB] dark:text-[#141926]"
          >
            Show all receipts
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredReceipts.map((receipt) => {
            const typeMeta = getReceiptTypeMeta(receipt.receiptType);
            const topHighlights = receipt.highlights
              .filter((h) => h.importance === 'high')
              .concat(receipt.highlights.filter((h) => h.importance !== 'high'))
              .slice(0, 3);

            return (
              <article
                key={receipt.id}
                onClick={() => setSelectedReceiptId(receipt.id)}
                className="surface-card group cursor-pointer rounded-[24px] border border-slate-200/80 bg-white p-4 transition hover:border-[#1B7A7E]/45 hover:shadow-md sm:p-5 dark:border-[#262E43] dark:bg-[#171C2B] dark:hover:border-[#8CE3CB]/45"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#E9F8F8] px-2.5 py-0.5 text-[10px] font-bold text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
                        {typeMeta.shortLabel}
                      </span>
                      <span className="text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]">
                        {formatShortDate(receipt.date)}
                        {receipt.time ? ` · ${receipt.time}` : ''}
                      </span>
                      {receipt.isTaxDeductible && (
                        <span className="rounded-full bg-[#DFEEC7] px-2 py-0.5 text-[10px] font-bold text-[#2D5B1E] dark:bg-[#243222] dark:text-[#B6E394]">
                          Tax
                        </span>
                      )}
                      {receipt.hasImage && (
                        <span
                          title="Original receipt photo saved"
                          className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#54607A] dark:bg-[#1F2537] dark:text-[#98A4BC]"
                        >
                          <ImageIcon className="h-2.5 w-2.5" />
                          Photo
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 truncate text-base font-extrabold text-[#161B2E] group-hover:text-[#155E63] sm:text-lg dark:text-[#F2F5FA] dark:group-hover:text-[#8CE3CB]">
                      {receipt.merchant}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-xs text-[#54607A] sm:text-sm dark:text-[#98A4BC]">
                      {receipt.summary}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right">
                      <span className="block text-lg font-extrabold text-[#161B2E] tabular-nums sm:text-xl dark:text-[#F2F5FA]">
                        {formatCurrency(receipt.total, cur)}
                      </span>
                      <span className="block text-[11px] text-[#7B879E] dark:text-[#7E8BA3]">
                        {receipt.category}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#8B97AE] transition group-hover:translate-x-0.5 group-hover:text-[#161B2E] dark:group-hover:text-white" />
                  </div>
                </div>

                {/* Adaptive Highlights Preview right on the card */}
                {topHighlights.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-[#242B40]">
                    {topHighlights.map((hl) => (
                      <ReceiptHighlightChip
                        key={hl.id}
                        highlight={hl}
                        todayKey={todayKey}
                        variant="compact"
                        onCopied={(label) => onNotify(`Copied ${label}`)}
                      />
                    ))}
                    {receipt.highlights.length > 3 && (
                      <span className="inline-flex items-center rounded-xl bg-[#F3F5F8] px-2.5 py-1.5 text-xs font-semibold text-[#64708A] dark:bg-[#1F2537] dark:text-[#98A4BC]">
                        +{receipt.highlights.length - 3} more
                      </span>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      <ReceiptDetailModal
        receipt={selectedReceipt}
        currency={cur}
        todayKey={todayKey}
        onClose={() => setSelectedReceiptId(null)}
        onEdit={(r) => {
          setSelectedReceiptId(null);
          onEditReceipt(r);
        }}
        onDelete={onDeleteReceipt}
        onNotify={onNotify}
      />
    </div>
  );
}
