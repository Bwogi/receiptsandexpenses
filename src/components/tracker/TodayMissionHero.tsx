import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Coffee,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type { AppSettings, DaySummary, WeekSummary } from '../../types';
import { formatCurrency, formatLongDate } from '../../lib/dates';
import { StatusBadge } from '../ui/StatusBadge';

interface TodayMissionHeroProps {
  settings: AppSettings;
  todayKey: string;
  selectedDate: string;
  selectedDay: DaySummary;
  weekSummary: WeekSummary;
  amountStillNeededForDay: number;
  onSelectDate: (dateKey: string) => void;
  onOpenLogModal: () => void;
  onQuickAddEntry: (amount: number, note: string) => void;
  onToggleRestDay: () => void;
  onToggleExcusedDay: () => void;
  onChangeDailyMinimum: (dailyMinimum: number) => void;
}

export function TodayMissionHero({
  settings,
  todayKey,
  selectedDate,
  selectedDay,
  weekSummary,
  amountStillNeededForDay,
  onSelectDate,
  onOpenLogModal,
  onQuickAddEntry,
  onToggleRestDay,
  onToggleExcusedDay,
  onChangeDailyMinimum,
}: TodayMissionHeroProps) {
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(selectedDay.target || settings.dailyMinimum));

  const { currencySymbol: cur, dailyMinimum } = settings;

  const pct =
    selectedDay.target > 0
      ? Math.min(100, Math.round((selectedDay.earned / selectedDay.target) * 100))
      : selectedDay.earned > 0
        ? 100
        : 0;

  const halfShiftPreset = Math.round((dailyMinimum * 0.5) / 5) * 5;

  function handleSaveGoal(e: FormEvent) {
    e.preventDefault();
    const parsed = Number.parseFloat(goalDraft);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onChangeDailyMinimum(Math.round(parsed * 100) / 100);
    setIsEditingGoal(false);
  }

  let missionTitle: string;
  let missionToneClass = 'text-[#161B2E] dark:text-[#F2F5FA]';

  if (selectedDay.isRestDay) {
    missionTitle =
      selectedDay.earned > 0
        ? `Rest day bonus: +${formatCurrency(selectedDay.earned, cur)}`
        : 'Rest day — recharge';
    missionToneClass = 'text-[#1B7A7E] dark:text-[#8CE3CB]';
  } else if (selectedDay.isExcusedDay) {
    missionTitle = 'Excused day off';
    missionToneClass = 'text-indigo-700 dark:text-indigo-300';
  } else if (selectedDay.status === 'hit') {
    missionTitle = selectedDay.isToday ? 'You won today!' : 'Day won!';
    missionToneClass = 'text-[#11684E] dark:text-[#8CE3CB]';
  } else if (selectedDay.isPast) {
    missionTitle = `${formatCurrency(selectedDay.shortfall, cur)} unmade balance`;
    missionToneClass = 'text-rose-600 dark:text-rose-300';
  } else if (selectedDay.isToday) {
    missionTitle = `${formatCurrency(amountStillNeededForDay, cur)} left to win today`;
  } else {
    missionTitle = `${formatCurrency(selectedDay.target, cur)} daily goal`;
  }

  return (
    <section className="surface-card rounded-[26px] border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
      {/* Header Row: Mission Title + Primary Log Income CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#64708A] dark:text-[#8E9AB2]">
              {selectedDay.isToday ? 'Today’s Mission' : formatLongDate(selectedDate)}
            </span>
            <StatusBadge
              status={selectedDay.status}
              shortfall={selectedDay.shortfall}
              surplus={selectedDay.surplus}
              todayRemaining={selectedDay.todayRemaining}
              currency={cur}
              compact
            />
            {!selectedDay.isToday && (
              <button
                type="button"
                onClick={() => onSelectDate(todayKey)}
                className="rounded-full bg-[#1E2438] px-2.5 py-0.5 text-[11px] font-semibold text-white transition hover:opacity-90 dark:bg-[#8CE3CB] dark:text-[#141926]"
              >
                Back to Today
              </button>
            )}
          </div>

          <h2
            className={`mt-2 text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl ${missionToneClass}`}
          >
            {missionTitle}
          </h2>

          {/* Earned / Target Readout + Inline Change Goal */}
          <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-[#161B2E] tabular-nums sm:text-4xl dark:text-[#F2F5FA]">
              {formatCurrency(selectedDay.earned, cur)}
            </span>
            {!selectedDay.isRestDay && !selectedDay.isExcusedDay ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-[#7B879E] tabular-nums sm:text-base dark:text-[#7E8BA3]">
                  of {formatCurrency(selectedDay.target, cur)} daily minimum
                </span>
                {!isEditingGoal && (
                  <button
                    type="button"
                    onClick={() => {
                      setGoalDraft(String(selectedDay.target || dailyMinimum));
                      setIsEditingGoal(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F3F5F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#4C5870] transition hover:bg-[#E7EBF2] hover:text-[#161B2E] dark:bg-[#1F2537] dark:text-[#A0ADC6] dark:hover:bg-[#29324A] dark:hover:text-white"
                  >
                    <Pencil className="h-3 w-3" />
                    Change
                  </button>
                )}
              </div>
            ) : (
              <span className="text-sm font-medium text-[#7B879E] dark:text-[#7E8BA3]">
                earned ({formatCurrency(0, cur)} required)
              </span>
            )}
          </div>
        </div>

        {/* Primary Action Button */}
        <button
          type="button"
          onClick={onOpenLogModal}
          className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[#1E2438] px-6 text-sm font-semibold text-white shadow-md transition hover:bg-[#2B334E] active:scale-[0.99] sm:w-auto dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
        >
          <Plus className="h-4 w-4" />
          <span>
            {selectedDay.isToday
              ? 'Log Income'
              : `Log ${formatLongDate(selectedDate).split(',')[0].slice(0, 3)} Income`}
          </span>
        </button>
      </div>

      {/* Inline Goal Editor */}
      {isEditingGoal && (
        <form
          onSubmit={handleSaveGoal}
          className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#B4E4E5] bg-[#F5F7FA] p-2.5 dark:border-[#274B52] dark:bg-[#1F2537]"
        >
          <span className="text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
            {selectedDay.isToday
              ? 'New daily goal:'
              : `Goal for ${formatLongDate(selectedDate).split(',')[0]}:`}
          </span>
          <div className="relative w-28">
            <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-xs font-bold text-[#7B879E]">
              {cur}
            </span>
            <input
              type="number"
              min="1"
              step="1"
              inputMode="decimal"
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
              aria-label="New daily minimum"
              className="h-8 w-full rounded-full border border-slate-200 bg-white pl-6 pr-2.5 text-base font-bold text-[#161B2E] tabular-nums outline-none focus:border-[#1E2438] sm:text-xs dark:border-[#343E57] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]"
            />
          </div>
          {[150, 200, 300, 400].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                onChangeDailyMinimum(preset);
                setIsEditingGoal(false);
              }}
              className="h-8 rounded-full bg-white px-2.5 text-xs font-semibold text-[#39455E] shadow-2xs hover:bg-[#E6F7F4] dark:bg-[#171C2B] dark:text-[#CBD5E1] dark:hover:bg-[#193338]"
            >
              {formatCurrency(preset, cur)}
            </button>
          ))}
          <button
            type="submit"
            className="inline-flex h-8 items-center gap-1 rounded-full bg-[#1E2438] px-3 text-xs font-semibold text-white dark:bg-[#8CE3CB] dark:text-[#141926]"
          >
            <Check className="h-3.5 w-3.5" />
            Save
          </button>
          <button
            type="button"
            onClick={() => setIsEditingGoal(false)}
            aria-label="Cancel editing daily goal"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#64708A] hover:bg-black/5 dark:text-[#A0ADC6] dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {/* Progress Bar */}
      {!selectedDay.isRestDay && !selectedDay.isExcusedDay && (
        <div className="mt-4">
          <div className="h-3 w-full overflow-hidden rounded-full bg-[#ECEFF5] dark:bg-[#232A3E]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                selectedDay.status === 'hit'
                  ? 'bg-[#2C8E89] dark:bg-[#8CE3CB]'
                  : selectedDay.status === 'shortfall'
                    ? 'bg-rose-500 dark:bg-rose-400'
                    : 'bg-[#469CA5] dark:bg-[#6CD9C8]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-[#64708A] tabular-nums dark:text-[#8E9AB2]">
            <span>{pct}% complete</span>
            {selectedDay.surplus > 0 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[#11684E] dark:text-[#8CE3CB]">
                <CheckCircle2 className="h-3.5 w-3.5" />+{formatCurrency(selectedDay.surplus, cur)}{' '}
                surplus
              </span>
            ) : (
              <span>
                {selectedDay.entries.length}{' '}
                {selectedDay.entries.length === 1 ? 'entry' : 'entries'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Bottom Bar: 1-Tap Quick Adds + Day-Type Toggles */}
      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#242B40]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[#7B879E] dark:text-[#7E8BA3]">
            Quick add:
          </span>
          {amountStillNeededForDay > 0 && amountStillNeededForDay !== dailyMinimum && (
            <button
              type="button"
              onClick={() => onQuickAddEntry(amountStillNeededForDay, 'Completed daily minimum')}
              className="rounded-full bg-[#1B7A7E] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 tabular-nums dark:bg-[#8CE3CB] dark:text-[#141926]"
            >
              +{formatCurrency(amountStillNeededForDay, cur)} (Win Day)
            </button>
          )}
          <button
            type="button"
            onClick={() => onQuickAddEntry(halfShiftPreset, 'Day Job — Shift')}
            className="rounded-full border border-slate-200/80 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#39455E] transition hover:bg-[#ECEFF5] tabular-nums dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]"
          >
            +{formatCurrency(halfShiftPreset, cur)} Day Job
          </button>
          <button
            type="button"
            onClick={() => onQuickAddEntry(100, 'Delivery — Shift')}
            className="rounded-full border border-slate-200/80 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#39455E] transition hover:bg-[#ECEFF5] tabular-nums dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]"
          >
            +{formatCurrency(100, cur)}
          </button>
          <button
            type="button"
            onClick={() => onQuickAddEntry(50, 'Tips — Quick add')}
            className="rounded-full border border-slate-200/80 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#39455E] transition hover:bg-[#ECEFF5] tabular-nums dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]"
          >
            +{formatCurrency(50, cur)}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleRestDay}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
              selectedDay.isRestDay
                ? 'border-[#8CE3CB]/60 bg-[#E6F7F4] text-[#11684E] dark:border-[#8CE3CB]/40 dark:bg-[#1B3A3A] dark:text-[#8CE3CB]'
                : 'border-slate-200/80 bg-[#F5F7FA] text-[#4C5870] hover:bg-[#ECEFF5] dark:border-[#2C354D] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#283047]'
            }`}
          >
            <Coffee className="h-3.5 w-3.5" />
            {selectedDay.isRestDay ? 'Switch to Workday' : 'Set as Day Off'}
          </button>

          {!selectedDay.isRestDay && (
            <button
              type="button"
              onClick={onToggleExcusedDay}
              title="Sick day or holiday ($0 required without moving your normal rest day)"
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                selectedDay.isExcusedDay
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/20 dark:text-indigo-200'
                  : 'border-slate-200/80 bg-white text-[#64708A] hover:bg-[#F5F7FA] dark:border-[#2C354D] dark:bg-[#171C2B] dark:text-[#9AA6BE] dark:hover:bg-[#1F2537]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {selectedDay.isExcusedDay ? 'Excused Off' : 'Sick / Holiday'}
            </button>
          )}
        </div>
      </div>

      {/* Concise Weekly Pace Strip */}
      <div className="mt-4 rounded-2xl bg-[#F4F6FA] px-3.5 py-2.5 dark:border dark:border-[#2A3248] dark:bg-[#1F2537]">
        <div className="flex items-start gap-2">
          {weekSummary.remainingForWeeklyGoal === 0 ? (
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#11684E] dark:text-[#8CE3CB]" />
          ) : weekSummary.requiredDailyPace > dailyMinimum ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
          ) : (
            <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[#1B7A7E] dark:text-[#8CE3CB]" />
          )}
          <p className="text-xs leading-relaxed text-[#39455E] dark:text-[#C5CFE3]">
            {weekSummary.remainingForWeeklyGoal === 0 ? (
              <>
                <strong className="text-[#11684E] dark:text-[#8CE3CB]">
                  Weekly {formatCurrency(weekSummary.weeklyTarget, cur)} goal hit!
                </strong>{' '}
                Everything else this week is pure surplus.
              </>
            ) : weekSummary.remainingWorkdays > 0 ? (
              <>
                <strong className="text-[#161B2E] dark:text-[#F2F5FA]">Weekly pace:</strong> Need{' '}
                <strong className="tabular-nums text-[#161B2E] dark:text-white">
                  {formatCurrency(weekSummary.requiredDailyPace, cur)}/day
                </strong>{' '}
                across {weekSummary.remainingWorkdays} remaining{' '}
                {weekSummary.remainingWorkdays === 1 ? 'workday' : 'workdays'}
                {weekSummary.requiredDailyPace > dailyMinimum
                  ? ` — or earn ${formatCurrency(Math.abs(weekSummary.netBalanceToDate), cur)} on your day off to wipe out earlier shortfalls.`
                  : ` to finish at ${formatCurrency(weekSummary.weeklyTarget, cur)}.`}
              </>
            ) : (
              <>
                Week finished {formatCurrency(weekSummary.remainingForWeeklyGoal, cur)} under{' '}
                {formatCurrency(weekSummary.weeklyTarget, cur)}.
              </>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
