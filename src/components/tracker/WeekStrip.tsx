import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import type { WeekSummary } from '../../types';
import {
  addDays,
  formatCompactCurrency,
  formatWeekRange,
  WEEKDAY_NAMES_SHORT,
} from '../../lib/dates';

interface WeekStripProps {
  weekSummary: WeekSummary;
  todayKey: string;
  selectedDate: string;
  currency: string;
  onSelectDate: (dateKey: string) => void;
}

export function WeekStrip({
  weekSummary,
  todayKey,
  selectedDate,
  currency,
  onSelectDate,
}: WeekStripProps) {
  const isViewingCurrentWeek =
    todayKey >= weekSummary.weekStartKey && todayKey <= weekSummary.weekEndKey;

  return (
    <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-4 sm:p-5 dark:border-[#262E43] dark:bg-[#171C2B]">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-[#64708A] dark:text-[#8E9AB2]" />
          <h2 className="truncate text-sm font-semibold text-[#161B2E] dark:text-[#F2F5FA]">
            {formatWeekRange(weekSummary.weekStartKey)}
          </h2>
          {!isViewingCurrentWeek && (
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className="shrink-0 rounded-full bg-[#1E2438] px-2.5 py-0.5 text-[11px] font-semibold text-white transition hover:opacity-90 dark:bg-[#8CE3CB] dark:text-[#141926]"
            >
              Today
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-full bg-[#F3F5F8] p-0.5 dark:bg-[#20263A]">
          <button
            type="button"
            onClick={() => onSelectDate(addDays(weekSummary.weekStartKey, -7))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#4C5870] transition hover:bg-white hover:text-[#161B2E] dark:text-[#9AA6BE] dark:hover:bg-[#2C354D] dark:hover:text-white"
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelectDate(addDays(weekSummary.weekStartKey, 7))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#4C5870] transition hover:bg-white hover:text-[#161B2E] dark:text-[#9AA6BE] dark:hover:bg-[#2C354D] dark:hover:text-white"
            aria-label="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {weekSummary.days.map((day) => {
          const isSelected = day.date === selectedDate;
          const dayNum = Number(day.date.slice(8, 10));

          let toneClass =
            'border-transparent bg-[#F5F7FA] hover:bg-[#ECEFF5] dark:bg-[#1F2537] dark:hover:bg-[#262E43]';
          if (isSelected) {
            toneClass =
              'border-[#1E2438] bg-[#1E2438] text-white shadow-sm dark:border-[#8CE3CB] dark:bg-[#8CE3CB] dark:text-[#141926]';
          } else if (day.status === 'hit') {
            toneClass =
              'border-[#B4E4E5]/70 bg-[#E6F7F4] hover:bg-[#D7F2ED] dark:border-[#2C5A57] dark:bg-[#183333] dark:hover:bg-[#1E3F3F]';
          } else if (day.status === 'shortfall') {
            toneClass =
              'border-rose-200/80 bg-rose-50/90 hover:bg-rose-100/80 dark:border-rose-500/30 dark:bg-rose-500/12 dark:hover:bg-rose-500/20';
          } else if (day.status === 'in_progress') {
            toneClass =
              'border-[#F1D89F] bg-[#FDF2D6] hover:bg-[#FAE7B8] dark:border-[#5D4C2D] dark:bg-[#3A3122] dark:hover:bg-[#473B28]';
          } else if (day.isExcusedDay) {
            toneClass =
              'border-indigo-200/80 bg-indigo-50/70 hover:bg-indigo-100/70 dark:border-indigo-500/30 dark:bg-indigo-500/12 dark:hover:bg-indigo-500/20';
          } else if (day.isRestDay) {
            toneClass =
              'border-dashed border-slate-300 bg-transparent hover:bg-[#F5F7FA] dark:border-[#343E57] dark:hover:bg-[#1F2537]';
          }

          const amountLabel = day.isRestDay
            ? day.earned > 0
              ? formatCompactCurrency(day.earned, currency, true)
              : 'Off'
            : day.isExcusedDay
              ? day.earned > 0
                ? formatCompactCurrency(day.earned, currency, true)
                : 'Exc'
              : day.earned > 0
                ? formatCompactCurrency(day.earned, currency)
                : day.isPast
                  ? `-${formatCompactCurrency(day.shortfall, currency)}`
                  : '—';

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDate(day.date)}
              className={`flex min-w-0 flex-col items-center overflow-hidden rounded-2xl border px-0.5 py-2 text-center transition sm:px-2 sm:py-2.5 ${toneClass}`}
            >
              <span
                className={`text-[10px] font-medium uppercase tracking-wide sm:text-[11px] ${
                  isSelected
                    ? 'text-white/70 dark:text-[#141926]/70'
                    : 'text-[#64708A] dark:text-[#8E9AB2]'
                }`}
              >
                {WEEKDAY_NAMES_SHORT[day.weekday]}
              </span>
              <span
                className={`mt-0.5 text-xs font-bold tabular-nums sm:text-sm ${
                  isSelected ? 'text-white dark:text-[#141926]' : 'text-[#161B2E] dark:text-[#F2F5FA]'
                }`}
              >
                {dayNum}
              </span>
              <span
                className={`mt-1 max-w-full truncate text-[10px] font-semibold tracking-tight tabular-nums sm:text-[11px] ${
                  isSelected
                    ? 'text-[#8CE3CB] dark:text-[#141926]'
                    : day.status === 'hit'
                      ? 'text-[#11684E] dark:text-[#8CE3CB]'
                      : day.status === 'shortfall'
                        ? 'text-rose-600 dark:text-rose-300'
                        : day.isRestDay
                          ? 'text-[#64708A] dark:text-[#8E9AB2]'
                          : 'text-[#39455E] dark:text-[#CBD5E1]'
                }`}
              >
                {amountLabel}
              </span>
              {day.isToday && (
                <span
                  className={`mt-1 h-1 w-3.5 rounded-full sm:w-4 ${
                    isSelected ? 'bg-[#8CE3CB] dark:bg-[#141926]' : 'bg-[#1B7A7E] dark:bg-[#8CE3CB]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
