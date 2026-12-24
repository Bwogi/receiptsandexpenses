import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Cloud, Moon, Sun } from 'lucide-react';
import type { AppSettings, Weekday } from '../../types';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthUser } from '../../lib/api';
import { getDefaultRestDays } from '../../lib/calculator';
import { formatCurrency, WEEKDAY_NAMES_SHORT } from '../../lib/dates';
import { BrandLogo } from '../ui/BrandLogo';

interface SetupWizardProps {
  settings: AppSettings;
  theme: ThemeMode;
  user: AuthUser | null;
  onToggleTheme: () => void;
  onBackToLanding: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onComplete: (partial: Partial<AppSettings>) => void;
}

const DAILY_PRESETS = [150, 200, 300, 400, 500];
const CURRENCY_PRESETS = ['$', '£', '€', '¥', 'A$', 'C$'];

const SCHEDULE_PRESETS: Array<{ label: string; restDays: Weekday[] }> = [
  { label: 'Sun off (6d)', restDays: [0] },
  { label: 'Sat & Sun off (5d)', restDays: [0, 6] },
  { label: 'No days off (7d)', restDays: [] },
];

export function SetupWizard({
  settings,
  theme,
  user,
  onToggleTheme,
  onBackToLanding,
  onOpenAuth,
  onComplete,
}: SetupWizardProps) {
  const [dailyInput, setDailyInput] = useState(String(settings.dailyMinimum));
  const [restDays, setRestDays] = useState<Weekday[]>(() => getDefaultRestDays(settings));
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol || '$');
  const [nameInput, setNameInput] = useState(
    user ? settings.userName || user.displayName || '' : ''
  );

  useEffect(() => {
    setDailyInput(String(settings.dailyMinimum));
  }, [settings.dailyMinimum]);

  useEffect(() => {
    if (user && !nameInput) {
      setNameInput(settings.userName || user.displayName || '');
    }
  }, [user, settings.userName, nameInput]);

  const workdays = 7 - restDays.length;
  const parsedDaily = Number.parseFloat(dailyInput);
  const validDaily = Number.isFinite(parsedDaily) && parsedDaily > 0 ? parsedDaily : 300;
  const weeklyGoal = validDaily * workdays;
  const approxMonthlyWorkdays = workdays >= 7 ? 30 : Math.round((workdays / 7) * 30.4);
  const monthlyGoal = validDaily * approxMonthlyWorkdays;
  const cur = currencySymbol.trim() || '$';

  // Only show optional name field if signed in AND we don't already have their name from signup
  const needsNamePrompt = Boolean(user && !user.displayName?.trim() && !settings.userName?.trim());

  function toggleRestDay(day: Weekday) {
    setRestDays((prev) => {
      if (prev.includes(day)) {
        return prev.filter((d) => d !== day);
      }
      // Always keep at least 1 workday per week
      if (prev.length >= 6) return prev;
      return [...prev, day].sort((a, b) => a - b);
    });
  }

  function isPresetActive(preset: Weekday[]): boolean {
    return (
      preset.length === restDays.length && preset.every((day, idx) => restDays[idx] === day)
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onComplete({
      dailyMinimum: Math.round(validDaily * 100) / 100,
      workdaysPerWeek: workdays,
      defaultRestDays: restDays,
      defaultRestDay: restDays[0] ?? 0,
      currencySymbol: cur,
      userName: user ? nameInput.trim() || user.displayName || '' : '',
    });
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#F3F5F8] text-[#161B2E] transition-colors duration-200 dark:bg-[#0D111C] dark:text-[#F2F5FA]">
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-[340px] max-w-3xl rounded-full bg-gradient-to-r from-[#8CE3CB]/25 via-[#93B4FF]/20 to-[#F9E6BE]/30 blur-3xl dark:from-[#8CE3CB]/10 dark:via-[#4F74C9]/12 dark:to-[#193338]/20"
      />

      {/* Minimal Header */}
      <header className="relative z-10 mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-3.5 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-6">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex min-w-0 items-center gap-1.5 rounded-full px-1.5 py-1.5 text-xs font-semibold text-[#54607A] transition hover:text-[#161B2E] sm:gap-2 sm:px-2 dark:text-[#98A4BC] dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1D2437] dark:ring-1 dark:ring-white/10">
            <BrandLogo className="h-6 w-6" />
          </div>
          <span className="truncate font-extrabold text-[#161B2E] dark:text-[#F2F5FA]">Receiptzy</span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!user && (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-300/80 bg-white px-3 text-xs font-semibold text-[#1E2438] shadow-xs transition hover:bg-slate-50 sm:px-3.5 dark:border-[#343E57] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#20273B]"
            >
              <Cloud className="h-3.5 w-3.5 shrink-0 text-[#54607A] dark:text-[#8CE3CB]" />
              <span>Sign in</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-300/80 bg-white text-[#1E2438] shadow-xs transition hover:bg-slate-50 dark:border-[#343E57] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#20273B]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Centered Dedicated Setup Card */}
      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-5 py-6 sm:px-6 sm:py-8">
        <div className="surface-card w-full rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-xl sm:p-8 dark:border-[#262E43] dark:bg-[#171C2B]">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F7F4] px-3 py-1 text-xs font-semibold text-[#11684E] dark:bg-[#193338] dark:text-[#8CE3CB]">
              {user
                ? `Welcome${user.displayName ? `, ${user.displayName}` : ''} · 15-second setup`
                : 'Step 1 of 1 · 15-second setup'}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Set your daily plan to win every day
            </h1>
            <p className="mt-1.5 text-sm text-[#64708A] dark:text-[#8E9AB2]">
              Pick your daily minimum and usual days off. You can adjust either anytime.
            </p>
          </div>

          {/* Live Goal Summary Strip */}
          <div className="mt-6 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl bg-[#CCEFEF] p-3 dark:border dark:border-[#274B52] dark:bg-[#193338]">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#155E63] dark:text-[#9FD3D7]">
                Daily Floor
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-[#161B2E] tabular-nums sm:text-xl dark:text-[#F2F5FA]">
                {formatCurrency(validDaily, cur)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#D7E3FA] p-3 dark:border dark:border-[#303E5E] dark:bg-[#20293E]">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#354B7A] dark:text-[#A3B9E6]">
                Weekly ({workdays}d)
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-[#161B2E] tabular-nums sm:text-xl dark:text-[#F2F5FA]">
                {formatCurrency(weeklyGoal, cur)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#DFEEC7] p-3 dark:border dark:border-[#364B33] dark:bg-[#243222]">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#36522C] dark:text-[#A8CFA0]">
                Monthly (~{approxMonthlyWorkdays}d)
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-[#11684E] tabular-nums sm:text-xl dark:text-[#8CE3CB]">
                {formatCurrency(monthlyGoal, cur)}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {/* 1. Daily Minimum */}
            <div>
              <label
                htmlFor="wizard-daily-min"
                className="block text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]"
              >
                1. Daily minimum target
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {DAILY_PRESETS.map((val) => {
                  const active = validDaily === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDailyInput(String(val))}
                      className={`h-10 rounded-full px-4 text-xs font-bold tabular-nums transition ${
                        active
                          ? 'bg-[#1E2438] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                          : 'bg-[#F3F5F8] text-[#4C5870] hover:bg-[#E7EBF2] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]'
                      }`}
                    >
                      {formatCurrency(val, cur)}
                    </button>
                  );
                })}
                <div className="relative min-w-[110px] flex-1">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-bold text-[#7B879E]">
                    {cur}
                  </span>
                  <input
                    id="wizard-daily-min"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="decimal"
                    value={dailyInput}
                    onChange={(e) => setDailyInput(e.target.value)}
                    aria-label="Custom daily minimum"
                    className="h-10 w-full rounded-full border border-slate-200 bg-[#F5F7FA] pl-8 pr-4 text-base font-bold text-[#161B2E] tabular-nums outline-none focus:border-[#1E2438] focus:bg-white sm:text-sm dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]"
                  />
                </div>
              </div>
            </div>

            {/* 2. Usual Days Off (Multi-select: 0 to 6 days off) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                  2. Usual days off (tap any — 1, 2, or more)
                </span>
                <span className="rounded-full bg-[#F3F5F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#161B2E] tabular-nums dark:bg-[#1F2537] dark:text-[#8CE3CB]">
                  {workdays} {workdays === 1 ? 'workday' : 'workdays'} ·{' '}
                  {restDays.length === 0
                    ? 'no days off'
                    : `${restDays.length} ${restDays.length === 1 ? 'day' : 'days'} off`}
                </span>
              </div>

              {/* Quick schedule presets */}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SCHEDULE_PRESETS.map((preset) => {
                  const active = isPresetActive(preset.restDays);
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setRestDays(preset.restDays)}
                      className={`h-8 rounded-full px-3 text-[11px] font-semibold transition ${
                        active
                          ? 'bg-[#1B7A7E] text-white dark:bg-[#8CE3CB]/20 dark:text-[#8CE3CB] dark:ring-1 dark:ring-[#8CE3CB]/50'
                          : 'bg-[#F5F7FA] text-[#54607A] hover:bg-[#E7EBF2] dark:bg-[#1B2234] dark:text-[#98A4BC] dark:hover:bg-[#242C42]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Multi-select weekday pills */}
              <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                {WEEKDAY_NAMES_SHORT.map((dayName, idx) => {
                  const weekday = idx as Weekday;
                  const active = restDays.includes(weekday);
                  const disabled = !active && restDays.length >= 6;
                  return (
                    <button
                      key={dayName}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => toggleRestDay(weekday)}
                      className={`flex h-11 flex-col items-center justify-center rounded-2xl text-xs font-semibold transition disabled:opacity-40 ${
                        active
                          ? 'bg-[#1E2438] text-white shadow-xs dark:bg-[#8CE3CB] dark:text-[#141926]'
                          : 'bg-[#F3F5F8] text-[#4C5870] hover:bg-[#E7EBF2] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]'
                      }`}
                    >
                      <span>{dayName}</span>
                      <span
                        className={`text-[9px] font-medium ${
                          active
                            ? 'text-[#8CE3CB] dark:text-[#141926]/80'
                            : 'text-[#8B97AE] dark:text-[#6E7A94]'
                        }`}
                      >
                        {active ? 'Off' : 'Work'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Currency */}
            <div>
              <span className="block text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                3. Currency
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CURRENCY_PRESETS.map((sym) => {
                  const active = currencySymbol === sym;
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setCurrencySymbol(sym)}
                      className={`h-9 min-w-[44px] rounded-full px-3.5 text-xs font-bold transition ${
                        active
                          ? 'bg-[#1E2438] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                          : 'bg-[#F3F5F8] text-[#4C5870] hover:bg-[#E7EBF2] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]'
                      }`}
                    >
                      {sym}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional First Name — only asked if signed in without a name */}
            {needsNamePrompt && (
              <div>
                <label
                  htmlFor="wizard-name"
                  className="block text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]"
                >
                  4. Your first name (optional)
                </label>
                <input
                  id="wizard-name"
                  type="text"
                  placeholder="e.g., Alex"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="mt-2 h-11 w-full rounded-2xl border border-slate-200 bg-[#F5F7FA] px-4 text-base text-[#161B2E] outline-none placeholder:text-[#8B97AE] focus:border-[#1E2438] focus:bg-white sm:text-sm dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:placeholder:text-[#6E7A94] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]"
                />
              </div>
            )}

            {/* Action */}
            <div className="space-y-2.5 pt-2">
              <button
                type="submit"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1E2438] px-7 text-sm font-semibold text-white shadow-md transition hover:bg-[#2B334E] active:scale-[0.99] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
              >
                <span>Start Winning Today</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              {!user && (
                <p className="text-center text-xs text-[#64708A] dark:text-[#8E9AB2]">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="font-semibold text-[#1B7A7E] underline-offset-2 hover:underline dark:text-[#8CE3CB]"
                  >
                    Sign in to restore your data
                  </button>
                </p>
              )}
            </div>
          </form>
        </div>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-2xl px-5 pb-5 text-center text-xs text-[#7B879E] sm:px-6 dark:text-[#6E7A94]">
        Property of Odelabs LLC
      </footer>
    </div>
  );
}
