import { History } from 'lucide-react';
import type { AllTimeSummary } from '../../types';
import { formatCurrency, formatShortDate } from '../../lib/dates';

interface AllTimeBalanceCardProps {
  summary: AllTimeSummary;
  currency: string;
}

export function AllTimeBalanceCard({ summary, currency }: AllTimeBalanceCardProps) {
  if (!summary.firstLoggedDate) return null;

  const isRecovered = summary.cumulativeNetBalance >= 0;

  return (
    <section className="surface-card flex flex-col gap-4 rounded-[24px] border border-slate-200/70 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-[#262E43] dark:bg-[#171C2B]">
      <div className="flex items-start gap-3 sm:items-center">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E6F7F4] text-[#11684E] dark:bg-[#193338] dark:text-[#8CE3CB]">
          <History className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-[#161B2E] dark:text-[#F2F5FA]">
            All-Time Carryover Balance
          </h2>
          <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
            Since {formatShortDate(summary.firstLoggedDate)} · {summary.daysHit} hit /{' '}
            {summary.daysShortfall} missed workdays
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs tabular-nums sm:flex sm:items-center sm:gap-6">
        <div>
          <span className="block text-[10px] uppercase text-[#7B879E] dark:text-[#7E8BA3]">
            All-Time Unmade
          </span>
          <span
            className={`text-sm font-bold ${
              summary.grossShortfall > 0
                ? 'text-rose-600 dark:text-rose-300'
                : 'text-[#11684E] dark:text-[#8CE3CB]'
            }`}
          >
            {summary.grossShortfall > 0
              ? `-${formatCurrency(summary.grossShortfall, currency)}`
              : formatCurrency(0, currency)}
          </span>
        </div>

        <div>
          <span className="block text-[10px] uppercase text-[#7B879E] dark:text-[#7E8BA3]">
            All-Time Surplus
          </span>
          <span className="text-sm font-bold text-[#11684E] dark:text-[#8CE3CB]">
            +{formatCurrency(summary.totalSurplus, currency)}
          </span>
        </div>

        <div className="text-right">
          <span className="block text-[10px] uppercase text-[#7B879E] dark:text-[#7E8BA3]">
            Cumulative Net
          </span>
          <span
            className={`text-sm font-extrabold ${
              isRecovered
                ? 'text-[#11684E] dark:text-[#8CE3CB]'
                : 'text-rose-600 dark:text-rose-300'
            }`}
          >
            {formatCurrency(summary.cumulativeNetBalance, currency, true)}
          </span>
        </div>
      </div>
    </section>
  );
}
