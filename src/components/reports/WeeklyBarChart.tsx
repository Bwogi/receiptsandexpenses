import type { WeekSummary } from '../../types';
import {
  formatCompactCurrency,
  formatCurrency,
  formatShortDate,
  WEEKDAY_NAMES_SHORT,
} from '../../lib/dates';

interface WeeklyBarChartProps {
  weekSummary: WeekSummary;
  dailyMinimum: number;
  currency: string;
  onEditDay: (dateKey: string) => void;
  title?: string;
}

export function WeeklyBarChart({
  weekSummary,
  dailyMinimum,
  currency,
  onEditDay,
  title,
}: WeeklyBarChartProps) {
  const maxBarValue = Math.max(
    dailyMinimum * 1.25,
    ...weekSummary.days.map((d) => d.earned)
  );
  const targetLinePct = Math.min(100, (dailyMinimum / maxBarValue) * 100);

  const avgPerWorkday =
    weekSummary.workdaysElapsed > 0
      ? Math.round(weekSummary.totalEarned / weekSummary.workdaysElapsed)
      : 0;

  return (
    <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-4 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
      <div className="mb-4 flex flex-col gap-2 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
            {title ?? `Daily Earnings vs. ${formatCurrency(dailyMinimum, currency)} Minimum`}
          </h2>
          <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
            Goal {formatCurrency(dailyMinimum, currency)} a day · average{' '}
            {formatCurrency(avgPerWorkday, currency)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64708A] sm:text-xs dark:text-[#8E9AB2]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#3F949C] dark:bg-[#52BAC0]" /> Hit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-rose-500 dark:bg-rose-400" /> Shortfall
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-500 dark:bg-amber-400" /> Today
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#8CE3CB]" /> Rest Bonus
          </span>
        </div>
      </div>

      <div className="mt-2 pl-12 sm:pl-20">
        {/* Dollar value row above plot area */}
        <div className="mb-2 grid grid-cols-7 gap-1 text-center sm:gap-4">
          {weekSummary.days.map((day) => (
            <span
              key={`val-${day.date}`}
              className={`min-w-0 truncate text-[10px] font-bold tracking-tight tabular-nums sm:text-xs ${
                day.status === 'shortfall'
                  ? 'text-rose-600 dark:text-rose-300'
                  : day.status === 'hit'
                    ? 'text-[#1B7A7E] dark:text-[#8CE3CB]'
                    : day.isRestDay
                      ? 'text-[#8B97AE] dark:text-[#66738E]'
                      : 'text-[#39455E] dark:text-[#CBD5E1]'
              }`}
            >
              {day.earned > 0
                ? formatCompactCurrency(day.earned, currency)
                : day.isRestDay
                  ? 'Off'
                  : `${currency}0`}
            </span>
          ))}
        </div>

        {/* Plot Area with pixel-exact dashed reference line */}
        <div className="relative h-40 border-b border-slate-200/80 sm:h-44 dark:border-[#2A3248]">
          <div
            className="pointer-events-none absolute right-0 left-0 z-10 border-t-2 border-dashed border-[#2C8E89]/80 dark:border-[#78DAC8]/80"
            style={{ bottom: `${targetLinePct}%` }}
          >
            <span className="absolute top-0 -left-12 -translate-y-1/2 rounded-full bg-[#E6F7F4] px-1.5 py-0.5 text-[9px] font-bold text-[#155E63] tabular-nums sm:-left-20 sm:px-2 sm:text-[10px] dark:bg-[#1B3A3A] dark:text-[#8CE3CB]">
              {formatCompactCurrency(dailyMinimum, currency)}
            </span>
          </div>

          <div className="grid h-full grid-cols-7 items-end gap-1 sm:gap-4">
            {weekSummary.days.map((day) => {
              const earnedPct = Math.min(100, (day.earned / maxBarValue) * 100);
              const missingGapPct =
                day.status === 'shortfall'
                  ? Math.max(0, targetLinePct - earnedPct)
                  : 0;

              let barColor = 'bg-slate-200 dark:bg-[#2A3248]';
              if (day.status === 'hit') barColor = 'bg-[#3F949C] dark:bg-[#52BAC0]';
              else if (day.status === 'shortfall') barColor = 'bg-rose-500/85 dark:bg-rose-400/85';
              else if (day.status === 'in_progress') barColor = 'bg-amber-500/90 dark:bg-amber-400/90';
              else if (day.status === 'rest_bonus') barColor = 'bg-[#8CE3CB]';

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => onEditDay(day.date)}
                  className="group flex h-full w-full flex-col items-center justify-end focus:outline-none"
                  title={`Click to edit ${formatShortDate(day.date)}`}
                >
                  <div className="relative flex h-full w-full max-w-[44px] flex-col justify-end rounded-t-xl bg-[#F3F5F8]/80 dark:bg-[#1E2436]">
                    {missingGapPct > 0 && (
                      <div
                        className="w-full rounded-t-lg border border-b-0 border-dashed border-rose-300 bg-rose-100/75 dark:border-rose-400/40 dark:bg-rose-500/15"
                        style={{ height: `${missingGapPct}%` }}
                      />
                    )}
                    <div
                      className={`w-full transition-all group-hover:opacity-85 ${
                        missingGapPct > 0 ? 'rounded-b-none' : 'rounded-t-xl'
                      } ${barColor}`}
                      style={{ height: `${day.earned > 0 ? Math.max(3, earnedPct) : 0}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Weekday & Date axis labels below plot area */}
        <div className="mt-2.5 grid grid-cols-7 gap-1 text-center sm:gap-4">
          {weekSummary.days.map((day) => (
            <button
              key={`lbl-${day.date}`}
              type="button"
              onClick={() => onEditDay(day.date)}
              className="min-w-0 text-center hover:opacity-80"
            >
              <div className="text-[11px] font-semibold text-[#4C5870] sm:text-xs dark:text-[#A0ADC6]">
                {WEEKDAY_NAMES_SHORT[day.weekday]}
              </div>
              <div className="hidden text-[10px] text-[#8B97AE] tabular-nums sm:block dark:text-[#6E7A94]">
                {day.date.slice(5)}
              </div>
              <div className="text-[10px] text-[#8B97AE] tabular-nums sm:hidden dark:text-[#6E7A94]">
                {Number(day.date.slice(8, 10))}
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
