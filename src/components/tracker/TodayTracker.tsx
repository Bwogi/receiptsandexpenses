import { AlertCircle, CalendarCheck2, Camera, ChevronRight, Receipt, Scale } from 'lucide-react';
import type { AppData, DaySummary, WeekSummary } from '../../types';
import { formatCurrency } from '../../lib/dates';
import { getReceiptsForDate } from '../../lib/receipts';
import { KpiCard } from '../ui/KpiCard';
import { ProgressRing } from '../ui/ProgressRing';
import { TodayMissionHero } from './TodayMissionHero';
import { WeekStrip } from './WeekStrip';
import { EntriesListCard } from './EntriesListCard';

interface TodayTrackerProps {
  data: AppData;
  todayKey: string;
  selectedDate: string;
  selectedDay: DaySummary;
  weekSummary: WeekSummary;
  onSelectDate: (dateKey: string) => void;
  onOpenLogModal: () => void;
  onOpenScanReceipt: (dateKey?: string) => void;
  onOpenReceiptsVault: () => void;
  onAddEntry: (dateKey: string, amount: number, note: string) => void;
  onUpdateEntry: (dateKey: string, entryId: string, amount: number, note: string) => void;
  onDeleteEntry: (dateKey: string, entryId: string) => void;
  onSetWeekRestDay: (weekStartKey: string, restDayDate: string) => void;
  onToggleExcusedDay: (dateKey: string) => void;
  onChangeDailyMinimum: (dailyMinimum: number) => void;
  onJumpToReports: (tab: 'weekly' | 'monthly') => void;
}

export function TodayTracker({
  data,
  todayKey,
  selectedDate,
  selectedDay,
  weekSummary,
  onSelectDate,
  onOpenLogModal,
  onOpenScanReceipt,
  onOpenReceiptsVault,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onSetWeekRestDay,
  onToggleExcusedDay,
  onChangeDailyMinimum,
  onJumpToReports,
}: TodayTrackerProps) {
  const { currencySymbol: cur, dailyMinimum } = data.settings;

  const amountStillNeededForDay =
    selectedDay.isRestDay || selectedDay.isExcusedDay
      ? 0
      : Math.max(0, Math.round((selectedDay.target - selectedDay.earned) * 100) / 100);

  const weeklyPct =
    weekSummary.weeklyTarget > 0
      ? Math.min(100, Math.round((weekSummary.totalEarned / weekSummary.weeklyTarget) * 100))
      : 0;

  function handleToggleRestDay() {
    onSetWeekRestDay(weekSummary.weekStartKey, selectedDate);
  }

  const dayReceipts = getReceiptsForDate(data.receipts, selectedDate);
  const daySpent =
    Math.round(dayReceipts.reduce((sum, r) => sum + r.total, 0) * 100) / 100;
  const dayNetTakeHome = Math.round((selectedDay.earned - daySpent) * 100) / 100;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. Primary Action: Today's Mission + Instant Logger */}
      <TodayMissionHero
        settings={data.settings}
        todayKey={todayKey}
        selectedDate={selectedDate}
        selectedDay={selectedDay}
        weekSummary={weekSummary}
        amountStillNeededForDay={amountStillNeededForDay}
        onSelectDate={onSelectDate}
        onOpenLogModal={onOpenLogModal}
        onQuickAddEntry={(amount, note) => onAddEntry(selectedDate, amount, note)}
        onToggleRestDay={handleToggleRestDay}
        onToggleExcusedDay={() => onToggleExcusedDay(selectedDate)}
        onChangeDailyMinimum={onChangeDailyMinimum}
      />

      {/* 2. Secondary Context: Week Strip + Week Scorecard (left) & Logged Shifts (right) */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <WeekStrip
            weekSummary={weekSummary}
            todayKey={todayKey}
            selectedDate={selectedDate}
            currency={cur}
            onSelectDate={onSelectDate}
          />

          {/* Compact 3-Tile Week Scorecard */}
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <KpiCard
              tone="aqua"
              icon={<CalendarCheck2 className="h-3.5 w-3.5" />}
              label={`Week (${weekSummary.workdaysTotal}d)`}
              value={formatCurrency(weekSummary.totalEarned, cur)}
              valueSuffix={`/ ${formatCurrency(weekSummary.weeklyTarget, cur)}`}
              rightVisual={
                <ProgressRing percent={weeklyPct} label={`${weeklyPct}%`} size={46} strokeWidth={4.5} />
              }
              footer={
                <button
                  type="button"
                  onClick={() => onJumpToReports('weekly')}
                  className="font-semibold text-[#155E63] hover:underline dark:text-[#8CE3CB]"
                >
                  Weekly Report →
                </button>
              }
            />

            <KpiCard
              tone="sand"
              icon={<AlertCircle className="h-3.5 w-3.5" />}
              label="Unmade"
              value={
                weekSummary.grossShortfall > 0
                  ? `-${formatCurrency(weekSummary.grossShortfall, cur)}`
                  : formatCurrency(0, cur)
              }
              valueTone={weekSummary.grossShortfall > 0 ? 'negative' : 'default'}
              footer={
                weekSummary.daysShortfall === 0
                  ? '0 missed days this week'
                  : `${weekSummary.daysShortfall} missed under ${formatCurrency(dailyMinimum, cur)}`
              }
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
              footer={
                <button
                  type="button"
                  onClick={() => onJumpToReports('monthly')}
                  className="font-semibold hover:underline"
                >
                  Monthly Report →
                </button>
              }
            />
          </section>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <EntriesListCard
            currency={cur}
            selectedDate={selectedDate}
            selectedDay={selectedDay}
            weekSummary={weekSummary}
            onOpenLogModal={onOpenLogModal}
            onUpdateEntry={onUpdateEntry}
            onDeleteEntry={onDeleteEntry}
          />

          {/* Compact Smart Receipts & Expenses Strip for the selected day */}
          <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-4 sm:p-5 dark:border-[#262E43] dark:bg-[#171C2B]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E9F8F8] text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
                  <Receipt className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                    Receipts &amp; Expenses
                  </h2>
                  <p className="text-[11px] text-[#64708A] dark:text-[#8E9AB2]">
                    {dayReceipts.length > 0
                      ? `${dayReceipts.length} ${dayReceipts.length === 1 ? 'receipt' : 'receipts'} · Spent ${formatCurrency(daySpent, cur)} · Net ${formatCurrency(dayNetTakeHome, cur, true)}`
                      : 'Snap receipts to save key details & track expenses'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenScanReceipt(selectedDate)}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-[#1B7A7E] px-3 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#8CE3CB] dark:text-[#141926]"
              >
                <Camera className="h-3.5 w-3.5" />
                Scan
              </button>
            </div>

            {dayReceipts.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-[#F8F9FC] dark:divide-[#242B40] dark:border-[#242B40] dark:bg-[#131826]">
                {dayReceipts.slice(0, 3).map((r) => (
                  <li
                    key={r.id}
                    onClick={onOpenReceiptsVault}
                    className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-xs transition hover:bg-white dark:hover:bg-[#1B2234]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                        {r.merchant}
                      </p>
                      <p className="truncate text-[11px] text-[#64708A] dark:text-[#8E9AB2]">
                        {r.highlights[0]
                          ? `${r.highlights[0].label}: ${r.highlights[0].value}`
                          : r.summary}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                      -{formatCurrency(r.total, cur)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              onClick={onOpenReceiptsVault}
              className="mt-3 flex w-full items-center justify-between rounded-xl px-2 py-1 text-xs font-semibold text-[#155E63] transition hover:bg-[#F3F5F8] dark:text-[#8CE3CB] dark:hover:bg-[#1F2537]"
            >
              <span>
                Open Smart Receipts Vault ({(data.receipts ?? []).length} saved)
              </span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
