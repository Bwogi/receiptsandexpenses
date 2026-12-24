import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Scale,
  TrendingUp,
} from 'lucide-react';
import type { AllTimeSummary, AppData, MonthSummary } from '../../types';
import { computeSourceBreakdown } from '../../lib/calculator';
import {
  formatCurrency,
  formatShortDate,
  parseDateKey,
  WEEKDAY_NAMES_SHORT,
} from '../../lib/dates';
import { buildMonthReportCsv, buildMonthTextSummary, triggerDownload } from '../../lib/export';
import { getReceiptsForRange } from '../../lib/receipts';
import { PeriodExpensesCard } from '../receipts/PeriodExpensesCard';
import { KpiCard } from '../ui/KpiCard';
import { ProgressRing } from '../ui/ProgressRing';
import { ReportHeader } from '../ui/ReportHeader';
import { AllTimeBalanceCard } from './AllTimeBalanceCard';
import { MonthlyCalendarGrid } from './MonthlyCalendarGrid';
import { SourceBreakdownCard } from './SourceBreakdownCard';

interface MonthlyReportProps {
  data: AppData;
  todayKey: string;
  monthSummary: MonthSummary;
  allTimeSummary: AllTimeSummary;
  onChangeMonth: (year: number, month: number) => void;
  onEditDay: (dateKey: string) => void;
  onJumpToWeek: (weekStartKey: string) => void;
  onScanReceipt?: () => void;
  onOpenReceiptsVault?: () => void;
  onNotify: (message: string) => void;
}

export function MonthlyReport({
  data,
  todayKey,
  monthSummary,
  allTimeSummary,
  onChangeMonth,
  onEditDay,
  onJumpToWeek,
  onScanReceipt,
  onOpenReceiptsVault,
  onNotify,
}: MonthlyReportProps) {
  const { currencySymbol: cur, dailyMinimum, weekStartsOn } = data.settings;
  const monthStartKey = monthSummary.days[0]?.date ?? `${monthSummary.monthKey}-01`;
  const monthEndKey =
    monthSummary.days[monthSummary.days.length - 1]?.date ?? `${monthSummary.monthKey}-31`;
  const monthReceipts = getReceiptsForRange(data.receipts, monthStartKey, monthEndKey);
  const monthExpensesTotal =
    Math.round(monthReceipts.reduce((sum, r) => sum + r.total, 0) * 100) / 100;

  const todayDate = parseDateKey(todayKey);
  const isCurrentMonth =
    monthSummary.year === todayDate.getFullYear() &&
    monthSummary.month === todayDate.getMonth();

  const monthlyPct =
    monthSummary.monthlyTarget > 0
      ? Math.min(100, Math.round((monthSummary.totalEarned / monthSummary.monthlyTarget) * 100))
      : 0;

  function shiftMonth(delta: number) {
    const dt = new Date(monthSummary.year, monthSummary.month + delta, 1);
    onChangeMonth(dt.getFullYear(), dt.getMonth());
  }

  function handleExportCsv() {
    const csv = buildMonthReportCsv(monthSummary);
    triggerDownload(
      `receiptzy-month-${monthSummary.monthKey}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  }

  function handleCopySummary() {
    const summary = buildMonthTextSummary(monthSummary, cur, monthExpensesTotal);
    navigator.clipboard
      ?.writeText(summary)
      .then(() => onNotify('Monthly summary copied'))
      .catch(() => onNotify('Copy not supported in this browser'));
  }

  const missedLedgerRows = monthSummary.missedDays.reduce<
    Array<{ day: (typeof monthSummary.missedDays)[number]; runningMissed: number }>
  >((acc, day) => {
    const prev = acc.length > 0 ? acc[acc.length - 1].runningMissed : 0;
    acc.push({
      day,
      runningMissed: Math.round((prev + day.shortfall) * 100) / 100,
    });
    return acc;
  }, []);

  return (
    <div className="space-y-5 sm:space-y-6">
      <ReportHeader
        eyebrow="Monthly Income & Unmade Balances Report"
        title={monthSummary.label}
        currentLabel="This Month"
        isCurrent={isCurrentMonth}
        onPrev={() => shiftMonth(-1)}
        onCurrent={() => onChangeMonth(todayDate.getFullYear(), todayDate.getMonth())}
        onNext={() => shiftMonth(1)}
        onExportCsv={handleExportCsv}
        onCopySummary={handleCopySummary}
        prevAriaLabel="Previous month"
        nextAriaLabel="Next month"
      />

      {/* 4 Signature Pastel Monthly KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          tone="sand"
          icon={<AlertCircle className="h-3.5 w-3.5" />}
          label="Total unmade"
          value={
            monthSummary.grossShortfall > 0
              ? `-${formatCurrency(monthSummary.grossShortfall, cur)}`
              : formatCurrency(0, cur)
          }
          valueTone={monthSummary.grossShortfall > 0 ? 'negative' : 'positive'}
          footer={`Across ${monthSummary.daysShortfall} missed ${
            monthSummary.daysShortfall === 1 ? 'workday' : 'workdays'
          }`}
        />

        <KpiCard
          tone="periwinkle"
          icon={<CalendarCheck2 className="h-3.5 w-3.5" />}
          label="Monthly earned"
          value={formatCurrency(monthSummary.totalEarned, cur)}
          valueSuffix={`/ ${formatCurrency(monthSummary.monthlyTarget, cur)}`}
          rightVisual={
            <ProgressRing
              percent={monthlyPct}
              label={`${monthlyPct}%`}
              size={48}
              strokeWidth={4.5}
              trackClassName="stroke-[#2B4380]/15 dark:stroke-white/15"
              indicatorClassName="stroke-[#3156A8] dark:stroke-[#93B4FF]"
            />
          }
          footer={
            <span className="tabular-nums">{monthSummary.workdaysTotal} workdays in month</span>
          }
        />

        <KpiCard
          tone="aqua"
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="Total surplus"
          value={`+${formatCurrency(monthSummary.totalSurplus, cur)}`}
          valueTone="positive"
          rightVisual={
            <ProgressRing
              percent={monthSummary.hitRate}
              label={`${monthSummary.hitRate}%`}
              size={48}
              strokeWidth={4.5}
            />
          }
          footer={`${monthSummary.daysHit} workdays hit min`}
        />

        <KpiCard
          tone="sage"
          icon={<Scale className="h-3.5 w-3.5" />}
          label="Net balance"
          value={formatCurrency(monthSummary.netBalanceToDate, cur, true)}
          valueTone={
            monthSummary.netBalanceToDate > 0
              ? 'positive'
              : monthSummary.netBalanceToDate < 0
                ? 'negative'
                : 'default'
          }
          footer={
            monthSummary.remainingWorkdays > 0 && monthSummary.remainingForMonthlyGoal > 0
              ? `Need ${formatCurrency(monthSummary.requiredDailyPace, cur)}/day over ${monthSummary.remainingWorkdays}d left`
              : monthSummary.netBalanceToDate >= 0
                ? 'On or ahead of pace'
                : 'Behind monthly target'
          }
        />
      </section>

      <AllTimeBalanceCard summary={allTimeSummary} currency={cur} />

      <MonthlyCalendarGrid
        monthSummary={monthSummary}
        dailyMinimum={dailyMinimum}
        weekStartsOn={weekStartsOn}
        currency={cur}
        onEditDay={onEditDay}
      />

      <SourceBreakdownCard
        items={computeSourceBreakdown(monthSummary.days)}
        currency={cur}
        periodLabel={monthSummary.label}
      />

      {onScanReceipt && onOpenReceiptsVault && (
        <PeriodExpensesCard
          receipts={monthReceipts}
          totalEarned={monthSummary.totalEarned}
          currency={cur}
          periodLabel={monthSummary.label}
          onScanReceipt={onScanReceipt}
          onOpenVault={onOpenReceiptsVault}
        />
      )}

      {/* Week-by-Week Breakdown */}
      <section className="surface-card overflow-hidden rounded-[24px] border border-slate-200/70 bg-white dark:border-[#262E43] dark:bg-[#171C2B]">
        <div className="border-b border-slate-100 px-4 py-4 sm:px-6 dark:border-[#242B40]">
          <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
            Week-by-Week Breakdown ({monthSummary.label})
          </h2>
          <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
            Tap any week to open its full 7-day Weekly Report
          </p>
        </div>

        {/* Mobile Cards (< md) */}
        <div className="divide-y divide-slate-100 md:hidden print:hidden dark:divide-[#242B40]">
          {monthSummary.weekSlices.map((slice) => (
            <button
              key={slice.weekStartKey}
              type="button"
              onClick={() => onJumpToWeek(slice.weekStartKey)}
              className="flex w-full flex-col gap-2 px-4 py-3.5 text-left transition hover:bg-[#F5F7FA] dark:hover:bg-[#1F2537]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                  {slice.label}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]">
                  {slice.daysHit}/{slice.workdaysInMonth} hit
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <span className="block text-[10px] uppercase text-[#7B879E] dark:text-[#7E8BA3]">
                    Earned
                  </span>
                  <span className="font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                    {formatCurrency(slice.earned, cur)}
                  </span>
                  <span className="text-[#7B879E] dark:text-[#7E8BA3]">
                    {' '}
                    / {formatCurrency(slice.target, cur)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-[#7B879E] dark:text-[#7E8BA3]">
                    Unmade
                  </span>
                  <span
                    className={
                      slice.grossShortfall > 0
                        ? 'font-bold text-rose-600 dark:text-rose-300'
                        : 'text-[#8B97AE] dark:text-[#66738E]'
                    }
                  >
                    {slice.grossShortfall > 0
                      ? `-${formatCurrency(slice.grossShortfall, cur)}`
                      : '—'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] uppercase text-[#7B879E] dark:text-[#7E8BA3]">
                    Net
                  </span>
                  <span
                    className={`font-bold ${
                      slice.netBalanceToDate > 0
                        ? 'text-[#11684E] dark:text-[#8CE3CB]'
                        : slice.netBalanceToDate < 0
                          ? 'text-rose-600 dark:text-rose-300'
                          : 'text-[#64708A] dark:text-[#8E9AB2]'
                    }`}
                  >
                    {formatCurrency(slice.netBalanceToDate, cur, true)}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Desktop & Print Table (md+) */}
        <div className="hidden overflow-x-auto md:block print:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-[#F8F9FC] text-xs font-semibold uppercase tracking-wider text-[#64708A] dark:border-[#242B40] dark:bg-[#1D2335] dark:text-[#8E9AB2]">
                <th className="px-5 py-3 lg:px-6">Week Slice</th>
                <th className="px-4 py-3 text-center">Workdays</th>
                <th className="px-4 py-3 text-right">Target</th>
                <th className="px-4 py-3 text-right">Earned</th>
                <th className="px-4 py-3 text-right">Unmade</th>
                <th className="px-4 py-3 text-right">Surplus</th>
                <th className="px-5 py-3 text-right lg:px-6">Net Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#242B40]">
              {monthSummary.weekSlices.map((slice) => (
                <tr
                  key={slice.weekStartKey}
                  onClick={() => onJumpToWeek(slice.weekStartKey)}
                  className="cursor-pointer transition hover:bg-[#F5F7FA] dark:hover:bg-[#1F2537]"
                >
                  <td className="px-5 py-3.5 font-semibold text-[#161B2E] lg:px-6 dark:text-[#F2F5FA]">
                    {slice.label}
                  </td>
                  <td className="px-4 py-3.5 text-center text-[#64708A] tabular-nums dark:text-[#8E9AB2]">
                    {slice.daysHit}/{slice.workdaysInMonth} hit
                  </td>
                  <td className="px-4 py-3.5 text-right text-[#64708A] tabular-nums dark:text-[#8E9AB2]">
                    {formatCurrency(slice.target, cur)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-bold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                    {formatCurrency(slice.earned, cur)}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-bold tabular-nums ${
                      slice.grossShortfall > 0
                        ? 'text-rose-600 dark:text-rose-300'
                        : 'text-[#8B97AE] dark:text-[#66738E]'
                    }`}
                  >
                    {slice.grossShortfall > 0
                      ? `-${formatCurrency(slice.grossShortfall, cur)}`
                      : '—'}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-semibold tabular-nums ${
                      slice.totalSurplus > 0
                        ? 'text-[#11684E] dark:text-[#8CE3CB]'
                        : 'text-[#8B97AE] dark:text-[#66738E]'
                    }`}
                  >
                    {slice.totalSurplus > 0
                      ? `+${formatCurrency(slice.totalSurplus, cur)}`
                      : '—'}
                  </td>
                  <td
                    className={`px-5 py-3.5 text-right font-bold tabular-nums lg:px-6 ${
                      slice.netBalanceToDate > 0
                        ? 'text-[#11684E] dark:text-[#8CE3CB]'
                        : slice.netBalanceToDate < 0
                          ? 'text-rose-600 dark:text-rose-300'
                          : 'text-[#64708A] dark:text-[#8E9AB2]'
                    }`}
                  >
                    {formatCurrency(slice.netBalanceToDate, cur, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dedicated Unmade Daily Balances Ledger */}
      <section className="surface-card overflow-hidden rounded-[24px] border border-rose-200/70 bg-white dark:border-rose-500/25 dark:bg-[#171C2B]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100 bg-rose-50/40 px-4 py-4 sm:px-6 dark:border-rose-500/20 dark:bg-rose-500/8">
          <div className="flex items-center gap-2.5">
            {missedLedgerRows.length > 0 ? (
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#11684E] dark:text-[#8CE3CB]" />
            )}
            <div>
              <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                Unmade Daily Balances Ledger
              </h2>
              <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
                Past workdays in {monthSummary.label} under {formatCurrency(dailyMinimum, cur)}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-200 tabular-nums dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30">
            Total Unmade: {formatCurrency(monthSummary.grossShortfall, cur)}
          </span>
        </div>

        {missedLedgerRows.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm font-semibold text-[#11684E] dark:text-[#8CE3CB]">
              No unmade daily balances in {monthSummary.label}!
            </p>
            <p className="mt-1 text-xs text-[#64708A] dark:text-[#8E9AB2]">
              Every completed workday met or exceeded your {formatCurrency(dailyMinimum, cur)}{' '}
              minimum.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards (< md) */}
            <div className="divide-y divide-slate-100 md:hidden print:hidden dark:divide-[#242B40]">
              {missedLedgerRows.map(({ day, runningMissed }) => (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => onEditDay(day.date)}
                  className="flex w-full flex-col gap-1.5 px-4 py-3 text-left transition hover:bg-rose-50/40 dark:hover:bg-rose-500/10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                      {WEEKDAY_NAMES_SHORT[day.weekday]}, {formatShortDate(day.date)}
                    </span>
                    <span className="text-sm font-bold text-rose-600 tabular-nums dark:text-rose-300">
                      -{formatCurrency(day.shortfall, cur)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#64708A] tabular-nums dark:text-[#8E9AB2]">
                    <span>
                      Earned {formatCurrency(day.earned, cur)} / {formatCurrency(day.target, cur)}
                    </span>
                    <span className="font-semibold text-[#161B2E] dark:text-[#F2F5FA]">
                      Running: -{formatCurrency(runningMissed, cur)}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Desktop & Print Table (md+) */}
            <div className="hidden overflow-x-auto md:block print:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F8F9FC] text-xs font-semibold uppercase tracking-wider text-[#64708A] dark:border-[#242B40] dark:bg-[#1D2335] dark:text-[#8E9AB2]">
                    <th className="px-5 py-3 lg:px-6">Date</th>
                    <th className="px-4 py-3 text-right">Daily Minimum</th>
                    <th className="px-4 py-3 text-right">Earned</th>
                    <th className="px-4 py-3 text-right">Unmade Balance</th>
                    <th className="px-5 py-3 text-right lg:px-6">Running Missed Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#242B40]">
                  {missedLedgerRows.map(({ day, runningMissed }) => (
                    <tr
                      key={day.date}
                      onClick={() => onEditDay(day.date)}
                      className="cursor-pointer transition hover:bg-rose-50/40 dark:hover:bg-rose-500/10"
                    >
                      <td className="px-5 py-3 font-semibold text-[#161B2E] lg:px-6 dark:text-[#F2F5FA]">
                        {WEEKDAY_NAMES_SHORT[day.weekday]}, {formatShortDate(day.date)}
                      </td>
                      <td className="px-4 py-3 text-right text-[#64708A] tabular-nums dark:text-[#8E9AB2]">
                        {formatCurrency(day.target, cur)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-[#39455E] tabular-nums dark:text-[#CBD5E1]">
                        {formatCurrency(day.earned, cur)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-rose-600 tabular-nums dark:text-rose-300">
                        -{formatCurrency(day.shortfall, cur)}
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-[#161B2E] tabular-nums lg:px-6 dark:text-[#F2F5FA]">
                        -{formatCurrency(runningMissed, cur)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
