import type { DayStatus } from '../../types';
import { formatCurrency } from '../../lib/dates';

interface StatusBadgeProps {
  status: DayStatus;
  shortfall?: number;
  surplus?: number;
  todayRemaining?: number;
  currency: string;
  compact?: boolean;
}

export function StatusBadge({
  status,
  shortfall = 0,
  surplus = 0,
  todayRemaining = 0,
  currency,
  compact = false,
}: StatusBadgeProps) {
  switch (status) {
    case 'hit':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-[#8CE3CB]/15 dark:text-[#8CE3CB]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-[#8CE3CB]" />
          {compact
            ? 'Hit'
            : surplus > 0
              ? `Hit (+${formatCurrency(surplus, currency)})`
              : 'Minimum Hit'}
        </span>
      );
    case 'shortfall':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-rose-500/12 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-400/15 dark:text-rose-300">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500 dark:bg-rose-400" />
          {compact
            ? `-${formatCurrency(shortfall, currency)}`
            : `Missed ${formatCurrency(shortfall, currency)}`}
        </span>
      );
    case 'in_progress':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500 dark:bg-amber-300" />
          {compact
            ? `${formatCurrency(todayRemaining, currency)} left`
            : `${formatCurrency(todayRemaining, currency)} left today`}
        </span>
      );
    case 'rest':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-500/10 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
          Rest Day
        </span>
      );
    case 'rest_bonus':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-sky-500/12 px-2.5 py-0.5 text-xs font-semibold text-sky-700 dark:bg-sky-400/15 dark:text-sky-300">
          Rest Bonus +{formatCurrency(surplus, currency)}
        </span>
      );
    case 'excused':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-indigo-300" />
          {compact ? 'Excused' : 'Excused Day Off'}
        </span>
      );
    case 'upcoming':
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-500/8 px-2.5 py-0.5 text-xs font-medium text-slate-500 dark:bg-white/8 dark:text-slate-400">
          Upcoming
        </span>
      );
  }
}
