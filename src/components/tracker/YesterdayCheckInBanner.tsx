import { CalendarClock, Coffee, Plus, X } from 'lucide-react';
import type { DaySummary } from '../../types';
import { formatShortDate, WEEKDAY_NAMES_FULL } from '../../lib/dates';

interface YesterdayCheckInBannerProps {
  yesterday: DaySummary;
  onLogYesterday: (dateKey: string) => void;
  onMakeDayOff: (weekStartKey: string, dateKey: string) => void;
  onDismiss: (dateKey: string) => void;
}

export function YesterdayCheckInBanner({
  yesterday,
  onLogYesterday,
  onMakeDayOff,
  onDismiss,
}: YesterdayCheckInBannerProps) {
  const dayLabel = `${WEEKDAY_NAMES_FULL[yesterday.weekday]}, ${formatShortDate(yesterday.date)}`;

  return (
    <div className="no-print mb-5 flex flex-col gap-3 rounded-[22px] border border-[#F1D89F] bg-[#FDF2D6] px-4 py-3.5 text-[#161B2E] sm:flex-row sm:items-center sm:justify-between dark:border-[#5D4C2D] dark:bg-[#3A3122] dark:text-[#F2F5FA]">
      <div className="flex items-start gap-2.5 sm:items-center">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-800 sm:mt-0 dark:bg-amber-400/15 dark:text-amber-300">
          <CalendarClock className="h-4 w-4" />
        </div>
        <div className="text-xs leading-relaxed">
          <p className="font-semibold">
            Nothing logged for yesterday ({dayLabel})
          </p>
          <p className="text-[#5C5340] dark:text-[#C5B99E]">
            Did you forget to record earnings, or take your day off?
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onLogYesterday(yesterday.date)}
          className="inline-flex h-8 items-center gap-1 rounded-full bg-[#1E2438] px-3.5 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#8CE3CB] dark:text-[#141926]"
        >
          <Plus className="h-3.5 w-3.5" />
          Log {WEEKDAY_NAMES_FULL[yesterday.weekday].slice(0, 3)}
        </button>

        <button
          type="button"
          onClick={() => onMakeDayOff(yesterday.weekStartKey, yesterday.date)}
          className="inline-flex h-8 items-center gap-1 rounded-full border border-black/10 bg-white/80 px-3 text-xs font-semibold text-[#161B2E] transition hover:bg-white dark:border-white/15 dark:bg-white/10 dark:text-[#F2F5FA] dark:hover:bg-white/15"
        >
          <Coffee className="h-3.5 w-3.5" />
          Make Day Off
        </button>

        <button
          type="button"
          onClick={() => onDismiss(yesterday.date)}
          aria-label="Dismiss yesterday reminder"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#5C5340] transition hover:bg-black/5 dark:text-[#C5B99E] dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
