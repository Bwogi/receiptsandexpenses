import { Briefcase, Camera, ChevronRight, Receipt, Scale, Wallet } from 'lucide-react';
import type { ReceiptRecord } from '../../types';
import { formatCurrency, formatShortDate } from '../../lib/dates';
import { computeExpenseSummary } from '../../lib/receipts';

interface PeriodExpensesCardProps {
  receipts: ReceiptRecord[];
  totalEarned: number;
  currency: string;
  periodLabel: string;
  onScanReceipt: () => void;
  onOpenVault: () => void;
}

export function PeriodExpensesCard({
  receipts,
  totalEarned,
  currency,
  periodLabel,
  onScanReceipt,
  onOpenVault,
}: PeriodExpensesCardProps) {
  const summary = computeExpenseSummary(receipts);
  const netTakeHome = Math.round((totalEarned - summary.totalSpent) * 100) / 100;

  return (
    <section className="surface-card overflow-hidden rounded-[24px] border border-slate-200/70 bg-white dark:border-[#262E43] dark:bg-[#171C2B]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6 dark:border-[#242B40]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E9F8F8] text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
            <Receipt className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              Receipts, Expenses &amp; Net Take-Home
            </h2>
            <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">{periodLabel}</p>
          </div>
        </div>

        <div className="no-print flex items-center gap-2">
          <button
            type="button"
            onClick={onScanReceipt}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#1E2438] px-3.5 text-xs font-semibold text-white transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
          >
            <Camera className="h-3.5 w-3.5" />
            Scan receipt
          </button>
          <button
            type="button"
            onClick={onOpenVault}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200/90 bg-white px-3 text-xs font-semibold text-[#39455E] transition hover:bg-slate-50 dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1]"
          >
            Vault
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 3-Column Profit Summary */}
      <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-[#242B40]">
        <div className="px-4 py-4 sm:px-6">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64708A] dark:text-[#8E9AB2]">
            Income Earned
          </p>
          <p className="mt-1 text-xl font-extrabold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
            {formatCurrency(totalEarned, currency)}
          </p>
        </div>

        <div className="px-4 py-4 sm:px-6">
          <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#64708A] dark:text-[#8E9AB2]">
            <Wallet className="h-3 w-3" />
            Expenses ({summary.receiptCount})
          </p>
          <p className="mt-1 text-xl font-extrabold text-[#B91C1C] tabular-nums dark:text-[#FCA5A5]">
            {summary.totalSpent > 0 ? `-${formatCurrency(summary.totalSpent, currency)}` : formatCurrency(0, currency)}
          </p>
          {summary.taxDeductibleTotal > 0 && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D5B1E] dark:text-[#B6E394]">
              <Briefcase className="h-3 w-3" />
              {formatCurrency(summary.taxDeductibleTotal, currency)} tax-deductible
            </p>
          )}
        </div>

        <div className="px-4 py-4 sm:px-6">
          <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#64708A] dark:text-[#8E9AB2]">
            <Scale className="h-3 w-3" />
            Net Take-Home
          </p>
          <p
            className={`mt-1 text-xl font-extrabold tabular-nums ${
              netTakeHome >= 0
                ? 'text-[#11684E] dark:text-[#8CE3CB]'
                : 'text-[#B91C1C] dark:text-[#FCA5A5]'
            }`}
          >
            {formatCurrency(netTakeHome, currency, true)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#7B879E] dark:text-[#7E8BA3]">
            Income minus captured expenses
          </p>
        </div>
      </div>

      {/* Category Breakdown & Recent Receipts */}
      {summary.receiptCount > 0 ? (
        <div className="grid gap-5 border-t border-slate-100 px-4 py-4 sm:px-6 md:grid-cols-2 dark:border-[#242B40]">
          {/* Category bars */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64708A] dark:text-[#8E9AB2]">
              Spending by Category
            </h3>
            {summary.categoryBreakdown.slice(0, 5).map((item) => (
              <div key={item.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#161B2E] dark:text-[#F2F5FA]">
                    {item.category}{' '}
                    <span className="font-normal text-[#7B879E] dark:text-[#7E8BA3]">
                      ({item.count})
                    </span>
                  </span>
                  <span className="font-bold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                    {formatCurrency(item.total, currency)}{' '}
                    <span className="font-normal text-[#7B879E] dark:text-[#7E8BA3]">
                      · {item.percent}%
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1F2537]">
                  <div
                    className="h-full rounded-full bg-[#1B7A7E] dark:bg-[#8CE3CB]"
                    style={{ width: `${Math.max(4, item.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Period Receipts Preview */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64708A] dark:text-[#8E9AB2]">
              Captured Receipts ({receipts.length})
            </h3>
            <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-[#F8F9FC] dark:divide-[#242B40] dark:border-[#242B40] dark:bg-[#131826]">
              {receipts.slice(0, 4).map((r) => (
                <li
                  key={r.id}
                  onClick={onOpenVault}
                  className="flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-xs transition hover:bg-white dark:hover:bg-[#1B2234]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                      {r.merchant}
                    </p>
                    <p className="truncate text-[11px] text-[#64708A] dark:text-[#8E9AB2]">
                      {formatShortDate(r.date)} · {r.summary}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                    {formatCurrency(r.total, currency)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="border-t border-slate-100 bg-[#F8F9FC]/70 px-4 py-3.5 text-xs text-[#64708A] sm:px-6 dark:border-[#242B40] dark:bg-[#131826]/70 dark:text-[#8E9AB2]">
          No receipts recorded in this period yet. Tap <strong>Scan receipt</strong> to track
          expenses alongside your income and see true net take-home.
        </div>
      )}
    </section>
  );
}
