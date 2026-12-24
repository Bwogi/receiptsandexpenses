import type { MonthSummary } from '../../types';
import { formatCompactCurrency, formatCurrency } from '../../lib/dates';

interface MonthlyCalendarGridProps {
  monthSummary: MonthSummary;
  dailyMinimum: number;
  weekStartsOn: 0 | 1;
  currency: string;
  onEditDay: (dateKey: string) => void;
}

export function MonthlyCalendarGrid({
  monthSummary,
  dailyMinimum,
  weekStartsOn,
  currency,
  onEditDay,
}: MonthlyCalendarGridProps) {
  const firstDayOfWeek = monthSummary.days[0]?.weekday ?? 0;
  const leadingBlanks = (firstDayOfWeek - weekStartsOn + 7) % 7;
  const weekdayHeaders =
    weekStartsOn === 1
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-4 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
            Monthly Daily Calendar
          </h2>
          <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
            Tap any day to log or adjust · Min {formatCurrency(dailyMinimum, currency)}/workday
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64708A] sm:text-xs dark:text-[#8E9AB2]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3F949C] dark:bg-[#8CE3CB]" /> Hit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 dark:bg-rose-400" /> Shortfall
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500 dark:bg-amber-400" /> Today
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-slate-400 bg-slate-100 dark:border-slate-500 dark:bg-[#232A3E]" />{' '}
            Rest
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#64708A] sm:gap-2 sm:text-[11px] dark:text-[#8E9AB2]">
        {weekdayHeaders.map((h) => (
          <div key={h} className="py-1">
            {h}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-2">
        {Array.from({ length: leadingBlanks }).map((_, i) => (
          <div
            key={`blank-${i}`}
            className="rounded-xl bg-[#F5F7FA]/50 dark:bg-[#131826]/40"
          />
        ))}

        {monthSummary.days.map((day) => {
          const dayNum = Number(day.date.slice(8, 10));
          let boxStyle =
            'border-transparent bg-[#F5F7FA] hover:bg-[#ECEFF5] dark:border-[#242B40] dark:bg-[#1E2436] dark:hover:bg-[#262E43]';
          if (day.status === 'hit') {
            boxStyle =
              'border-[#B4E4E5]/70 bg-[#E6F7F4] hover:bg-[#D7F2ED] dark:border-[#2C5A57] dark:bg-[#183333] dark:hover:bg-[#1E3F3F]';
          } else if (day.status === 'shortfall') {
            boxStyle =
              'border-rose-200/80 bg-rose-50/90 hover:bg-rose-100/80 dark:border-rose-500/30 dark:bg-rose-500/12 dark:hover:bg-rose-500/20';
          } else if (day.status === 'in_progress') {
            boxStyle =
              'border-[#F1D89F] bg-[#FDF2D6] hover:bg-[#FAE7B8] dark:border-[#5D4C2D] dark:bg-[#3A3122] dark:hover:bg-[#473B28]';
          } else if (day.isExcusedDay) {
            boxStyle =
              'border-indigo-200/80 bg-indigo-50/70 hover:bg-indigo-100/70 dark:border-indigo-500/30 dark:bg-indigo-500/12 dark:hover:bg-indigo-500/20';
          } else if (day.isRestDay) {
            boxStyle =
              'border-dashed border-slate-300 bg-transparent hover:bg-[#F5F7FA] dark:border-[#343E57] dark:hover:bg-[#1E2436]';
          }

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onEditDay(day.date)}
              className={`flex min-h-[60px] min-w-0 flex-col justify-between overflow-hidden rounded-xl border p-1.5 text-left transition sm:min-h-[84px] sm:rounded-2xl sm:p-2.5 ${boxStyle} ${
                day.isToday
                  ? 'ring-2 ring-[#1E2438] ring-offset-1 dark:ring-[#8CE3CB] dark:ring-offset-[#171C2B]'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-0.5">
                <span className="text-[11px] font-bold text-[#161B2E] tabular-nums sm:text-xs dark:text-[#F2F5FA]">
                  {dayNum}
                </span>
                {(day.isRestDay || day.isExcusedDay) && (
                  <span className="rounded-full bg-slate-200/80 px-1 text-[8px] font-semibold uppercase text-[#4C5870] sm:px-1.5 sm:text-[9px] dark:bg-white/10 dark:text-[#A0ADC6]">
                    {day.isExcusedDay ? 'Exc' : 'Off'}
                  </span>
                )}
              </div>

              <div className="mt-1 min-w-0">
                {day.earned > 0 && (
                  <div className="truncate text-[10px] font-bold tracking-tight text-[#161B2E] tabular-nums sm:text-sm dark:text-[#F2F5FA]">
                    {formatCompactCurrency(day.earned, currency)}
                  </div>
                )}
                {day.status === 'shortfall' && (
                  <div className="truncate text-[9px] font-bold tracking-tight text-rose-600 tabular-nums sm:text-xs dark:text-rose-300">
                    -{formatCompactCurrency(day.shortfall, currency)}
                  </div>
                )}
                {day.status === 'hit' && day.surplus > 0 && (
                  <div className="hidden truncate text-xs font-semibold text-[#11684E] tabular-nums sm:block dark:text-[#8CE3CB]">
                    +{formatCompactCurrency(day.surplus, currency)}
                  </div>
                )}
                {day.status === 'in_progress' && (
                  <div className="truncate text-[9px] font-semibold text-amber-800 tabular-nums sm:text-[10px] dark:text-amber-300">
                    <span className="sm:hidden">
                      -{formatCompactCurrency(day.todayRemaining, currency)}
                    </span>
                    <span className="hidden sm:inline">
                      {formatCurrency(day.todayRemaining, currency)} left
                    </span>
                  </div>
                )}
                {day.status === 'rest_bonus' && (
                  <div className="hidden text-[10px] font-semibold text-[#1B7A7E] sm:block dark:text-[#8CE3CB]">
                    Bonus
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
