import { AlertCircle, CalendarCheck2, Edit3, Scale, Share2, TrendingUp } from 'lucide-react';
import type { AppData, WeekSummary } from '../../types';
import {
  addDays,
  formatCurrency,
  formatShortDate,
  formatWeekRange,
  WEEKDAY_NAMES_SHORT,
} from '../../lib/dates';
import { buildWeekReportCsv, buildWeekTextSummary, triggerDownload } from '../../lib/export';
import { computeSourceBreakdown } from '../../lib/calculator';
import { getReceiptsForRange } from '../../lib/receipts';
import { PeriodExpensesCard } from '../receipts/PeriodExpensesCard';
import { KpiCard } from '../ui/KpiCard';
import { ProgressRing } from '../ui/ProgressRing';
import { ReportHeader } from '../ui/ReportHeader';
import { StatusBadge } from '../ui/StatusBadge';
import { SourceBreakdownCard } from './SourceBreakdownCard';
import { WeeklyBarChart } from './WeeklyBarChart';

interface WeeklyReportProps {
  data: AppData;
  todayKey: string;
  currentWeekStartKey: string;
  weekSummary: WeekSummary;
  onChangeWeek: (weekStartKey: string) => void;
  onEditDay: (dateKey: string) => void;
  onShareWeek?: () => void;
  onScanReceipt?: () => void;
  onOpenReceiptsVault?: () => void;
  onNotify: (message: string) => void;
}

export function WeeklyReport({
  data,
  todayKey,
  currentWeekStartKey,
  weekSummary,
  onChangeWeek,
  onEditDay,
  onShareWeek,
  onScanReceipt,
  onOpenReceiptsVault,
  onNotify,
}: WeeklyReportProps) {
  const { currencySymbol: cur, dailyMinimum } = data.settings;
  const weekReceipts = getReceiptsForRange(
    data.receipts,
    weekSummary.weekStartKey,
    weekSummary.weekEndKey
  );
  const weekExpensesTotal =
    Math.round(weekReceipts.reduce((sum, r) => sum + r.total, 0) * 100) / 100;

  const isCurrentWeek =
    todayKey >= weekSummary.weekStartKey && todayKey <= weekSummary.weekEndKey;

  const weeklyPct =
    weekSummary.weeklyTarget > 0
      ? Math.min(100, Math.round((weekSummary.totalEarned / weekSummary.weeklyTarget) * 100))
      : 0;

  function handleExportCsv() {
    const csv = buildWeekReportCsv(weekSummary);
    triggerDownload(
      `receiptzy-week-${weekSummary.weekStartKey}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  }

  function handleCopySummary() {
    const summary = buildWeekTextSummary(weekSummary, cur, weekExpensesTotal);
    navigator.clipboard
      ?.writeText(summary)
      .then(() => onNotify('Weekly summary copied'))
      .catch(() => onNotify('Copy not supported in this browser'));
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <ReportHeader
        eyebrow="Weekly Performance & Shortfall Report"
        title={formatWeekRange(weekSummary.weekStartKey)}
        currentLabel="This Week"
        isCurrent={isCurrentWeek}
        onPrev={() => onChangeWeek(addDays(weekSummary.weekStartKey, -7))}
        onCurrent={() => onChangeWeek(currentWeekStartKey)}
        onNext={() => onChangeWeek(addDays(weekSummary.weekStartKey, 7))}
        onExportCsv={handleExportCsv}
        onCopySummary={handleCopySummary}
        prevAriaLabel="Previous week"
        nextAriaLabel="Next week"
      />

      {onShareWeek && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#B4E4E5]/70 bg-[#E9F8F8]/60 px-4 py-2.5 dark:border-[#274B52] dark:bg-[#193338]/70">
          <p className="text-xs font-medium text-[#155E63] dark:text-[#9FD3D7]">
            Celebrate your progress — generate a clean Win Card image (with optional hidden dollar
            amounts).
          </p>
          <button
            type="button"
            onClick={onShareWeek}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#1E2438] px-3.5 text-xs font-semibold text-white transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share Win Card
          </button>
        </div>
      )}

      {/* 4 Signature Pastel KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          tone="sand"
          icon={<AlertCircle className="h-3.5 w-3.5" />}
          label="Unmade balances"
          value={
            weekSummary.grossShortfall > 0
              ? `-${formatCurrency(weekSummary.grossShortfall, cur)}`
              : formatCurrency(0, cur)
          }
          valueTone={weekSummary.grossShortfall > 0 ? 'negative' : 'positive'}
          footer={
            <>
              {weekSummary.daysShortfall} missed{' '}
              {weekSummary.daysShortfall === 1 ? 'workday' : 'workdays'}
              {weekSummary.todayRemaining > 0
                ? ` (+${formatCurrency(weekSummary.todayRemaining, cur)} left today)`
                : ''}
            </>
          }
        />

        <KpiCard
          tone="periwinkle"
          icon={<CalendarCheck2 className="h-3.5 w-3.5" />}
          label="Total earned"
          value={formatCurrency(weekSummary.totalEarned, cur)}
          valueSuffix={`/ ${formatCurrency(weekSummary.weeklyTarget, cur)}`}
          rightVisual={
            <ProgressRing
              percent={weeklyPct}
              label={`${weeklyPct}%`}
              size={48}
              strokeWidth={4.5}
              trackClassName="stroke-[#2B4380]/15 dark:stroke-white/15"
              indicatorClassName="stroke-[#3156A8] dark:stroke-[#93B4FF]"
            />
          }
          footer={
            <span className="tabular-nums">
              {weekSummary.daysHit} of {weekSummary.workdaysTotal} workdays hit
            </span>
          }
        />

        <KpiCard
          tone="aqua"
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="Extra surplus"
          value={`+${formatCurrency(weekSummary.totalSurplus, cur)}`}
          valueTone="positive"
          footer={`Above ${formatCurrency(dailyMinimum, cur)} min & rest-day bonuses`}
        />

        <KpiCard
          tone="sage"
          icon={<Scale className="h-3.5 w-3.5" />}
          label="Net balance"
          value={formatCurrency(weekSummary.netBalanceToDate, cur, true)}
          valueTone={
            weekSummary.netBalanceToDate > 0
              ? 'positive'
              : weekSummary.netBalanceToDate < 0
                ? 'negative'
                : 'default'
          }
          badge={
            <span
              className={`inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold dark:bg-white/10 ${
                weekSummary.netBalanceToDate >= 0
                  ? 'text-[#11684E] dark:text-[#8CE3CB]'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  weekSummary.netBalanceToDate >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              {weekSummary.netBalanceToDate >= 0 ? 'Covered' : 'Deficit'}
            </span>
          }
          footer="Surplus minus unmade balances"
        />
      </section>

      <WeeklyBarChart
        weekSummary={weekSummary}
        dailyMinimum={dailyMinimum}
        currency={cur}
        onEditDay={onEditDay}
      />

      <SourceBreakdownCard
        items={computeSourceBreakdown(weekSummary.days)}
        currency={cur}
        periodLabel={formatWeekRange(weekSummary.weekStartKey)}
      />

      {onScanReceipt && onOpenReceiptsVault && (
        <PeriodExpensesCard
          receipts={weekReceipts}
          totalEarned={weekSummary.totalEarned}
          currency={cur}
          periodLabel={formatWeekRange(weekSummary.weekStartKey)}
          onScanReceipt={onScanReceipt}
          onOpenVault={onOpenReceiptsVault}
        />
      )}

      {/* Day-by-Day Weekly Ledger: Mobile Cards + Desktop Table */}
      <section className="surface-card overflow-hidden rounded-[24px] border border-slate-200/70 bg-white dark:border-[#262E43] dark:bg-[#171C2B]">
        <div className="border-b border-slate-100 px-4 py-4 sm:px-6 dark:border-[#242B40]">
          <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
            Day-by-Day Weekly Ledger
          </h2>
          <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
            Tap any day to add or edit earnings
          </p>
        </div>

        {/* Mobile Stacked Cards (< md) */}
        <div className="divide-y divide-slate-100 md:hidden print:hidden dark:divide-[#242B40]">
          {weekSummary.days.map((day) => (
            <button
              key={day.date}
              type="button"
              onClick={() => onEditDay(day.date)}
              className="flex w-full flex-col gap-2 px-4 py-3.5 text-left transition hover:bg-[#F5F7FA] dark:hover:bg-[#1F2537]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                    {WEEKDAY_NAMES_SHORT[day.weekday]}, {formatShortDate(day.date)}
                  </span>
                  {day.isToday && (
                    <span className="rounded-full bg-[#1E2438] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-[#8CE3CB] dark:text-[#141926]">
                      TODAY
                    </span>
                  )}
                </div>
                <StatusBadge
                  status={day.status}
                  shortfall={day.shortfall}
                  surplus={day.surplus}
                  todayRemaining={day.todayRemaining}
                  currency={cur}
                  compact
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <span className="block text-[10px] uppercase text-[#7B879E] dark:text-[#7E8BA3]">
                    Earned
                  </span>
                  <span className="font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                    {formatCurrency(day.earned, cur)}
                  </span>
                  <span className="text-[#7B879E] dark:text-[#7E8BA3]">
                    {' '}
                    / {formatCurrency(day.target, cur)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-[#7B879E] dark:text-[#7E8BA3]">
                    Unmade
                  </span>
                  <span
                    className={
                      day.shortfall > 0
                        ? 'font-bold text-rose-600 dark:text-rose-300'
                        : 'text-[#8B97AE] dark:text-[#66738E]'
                    }
                  >
                    {day.shortfall > 0 ? `-${formatCurrency(day.shortfall, cur)}` : '—'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] uppercase text-[#7B879E] dark:text-[#7E8BA3]">
                    Surplus
                  </span>
                  <span
                    className={
                      day.surplus > 0
                        ? 'font-semibold text-[#11684E] dark:text-[#8CE3CB]'
                        : 'text-[#8B97AE] dark:text-[#66738E]'
                    }
                  >
                    {day.surplus > 0 ? `+${formatCurrency(day.surplus, cur)}` : '—'}
                  </span>
                </div>
              </div>
            </button>
          ))}

          {/* Mobile Totals Footer */}
          <div className="bg-[#F5F7FA] px-4 py-3.5 text-xs dark:bg-[#1F2537]">
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              <span>Weekly Total ({weekSummary.workdaysTotal} Workdays)</span>
              <span className="tabular-nums">
                {formatCurrency(weekSummary.totalEarned, cur)} /{' '}
                {formatCurrency(weekSummary.weeklyTarget, cur)}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[#4C5870] tabular-nums dark:text-[#A0ADC6]">
              <span className="font-semibold text-rose-600 dark:text-rose-300">
                Unmade:{' '}
                {weekSummary.grossShortfall > 0
                  ? `-${formatCurrency(weekSummary.grossShortfall, cur)}`
                  : formatCurrency(0, cur)}
              </span>
              <span className="font-semibold text-[#11684E] dark:text-[#8CE3CB]">
                Surplus: +{formatCurrency(weekSummary.totalSurplus, cur)}
              </span>
              <span className="font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                Net: {formatCurrency(weekSummary.netBalanceToDate, cur, true)}
              </span>
            </div>
          </div>
        </div>

        {/* Desktop & Print Table (md+) */}
        <div className="hidden overflow-x-auto md:block print:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-[#F8F9FC] text-xs font-semibold uppercase tracking-wider text-[#64708A] dark:border-[#242B40] dark:bg-[#1D2335] dark:text-[#8E9AB2]">
                <th className="px-4 py-3 lg:px-6">Date</th>
                <th className="hidden px-3 py-3 lg:table-cell lg:px-4">Type</th>
                <th className="px-3 py-3 text-right lg:px-4">Target</th>
                <th className="px-3 py-3 text-right lg:px-4">Earned</th>
                <th className="px-3 py-3 text-right lg:px-4">Unmade</th>
                <th className="px-3 py-3 text-right lg:px-4">Surplus</th>
                <th className="px-3 py-3 lg:px-4">Status</th>
                <th className="no-print px-4 py-3 text-right lg:px-6">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#242B40]">
              {weekSummary.days.map((day) => (
                <tr
                  key={day.date}
                  onClick={() => onEditDay(day.date)}
                  className="cursor-pointer transition hover:bg-[#F5F7FA] dark:hover:bg-[#1F2537]"
                >
                  <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-[#161B2E] lg:px-6 dark:text-[#F2F5FA]">
                    {WEEKDAY_NAMES_SHORT[day.weekday]}, {formatShortDate(day.date)}
                    {day.isToday && (
                      <span className="ml-2 rounded-full bg-[#1E2438] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-[#8CE3CB] dark:text-[#141926]">
                        TODAY
                      </span>
                    )}
                  </td>
                  <td className="hidden px-3 py-3.5 text-[#64708A] lg:table-cell lg:px-4 dark:text-[#8E9AB2]">
                    {day.isRestDay ? 'Rest Day' : day.isExcusedDay ? 'Excused Off' : 'Workday'}
                  </td>
                  <td className="px-3 py-3.5 text-right text-[#64708A] tabular-nums lg:px-4 dark:text-[#8E9AB2]">
                    {formatCurrency(day.target, cur)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-bold text-[#161B2E] tabular-nums lg:px-4 dark:text-[#F2F5FA]">
                    {formatCurrency(day.earned, cur)}
                  </td>
                  <td
                    className={`px-3 py-3.5 text-right font-bold tabular-nums lg:px-4 ${
                      day.shortfall > 0
                        ? 'text-rose-600 dark:text-rose-300'
                        : 'text-[#8B97AE] dark:text-[#66738E]'
                    }`}
                  >
                    {day.shortfall > 0 ? `-${formatCurrency(day.shortfall, cur)}` : '—'}
                  </td>
                  <td
                    className={`px-3 py-3.5 text-right font-semibold tabular-nums lg:px-4 ${
                      day.surplus > 0
                        ? 'text-[#11684E] dark:text-[#8CE3CB]'
                        : 'text-[#8B97AE] dark:text-[#66738E]'
                    }`}
                  >
                    {day.surplus > 0 ? `+${formatCurrency(day.surplus, cur)}` : '—'}
                  </td>
                  <td className="px-3 py-3.5 lg:px-4">
                    <StatusBadge
                      status={day.status}
                      shortfall={day.shortfall}
                      surplus={day.surplus}
                      todayRemaining={day.todayRemaining}
                      currency={cur}
                      compact
                    />
                  </td>
                  <td className="no-print px-4 py-3.5 text-right lg:px-6">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64708A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white">
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-[#F8F9FC] font-bold text-[#161B2E] dark:border-[#2C354D] dark:bg-[#1D2335] dark:text-[#F2F5FA]">
                <td className="px-4 py-3.5 lg:hidden">
                  Total ({weekSummary.workdaysTotal}d)
                </td>
                <td className="hidden px-6 py-3.5 lg:table-cell" colSpan={2}>
                  Weekly Total ({weekSummary.workdaysTotal} Workdays)
                </td>
                <td className="px-3 py-3.5 text-right tabular-nums lg:px-4">
                  {formatCurrency(weekSummary.weeklyTarget, cur)}
                </td>
                <td className="px-3 py-3.5 text-right tabular-nums lg:px-4">
                  {formatCurrency(weekSummary.totalEarned, cur)}
                </td>
                <td className="px-3 py-3.5 text-right text-rose-600 tabular-nums lg:px-4 dark:text-rose-300">
                  {weekSummary.grossShortfall > 0
                    ? `-${formatCurrency(weekSummary.grossShortfall, cur)}`
                    : formatCurrency(0, cur)}
                </td>
                <td className="px-3 py-3.5 text-right text-[#11684E] tabular-nums lg:px-4 dark:text-[#8CE3CB]">
                  +{formatCurrency(weekSummary.totalSurplus, cur)}
                </td>
                <td className="px-3 py-3.5 text-xs lg:px-4" colSpan={2}>
                  Net: {formatCurrency(weekSummary.netBalanceToDate, cur, true)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
