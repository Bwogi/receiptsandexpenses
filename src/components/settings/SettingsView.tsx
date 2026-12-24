import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Cloud,
  CloudOff,
  Database,
  Download,
  KeyRound,
  LogOut,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type { AppData, AppSettings, Weekday } from '../../types';
import type { SyncStatus } from '../../hooks/useAuthSync';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthUser } from '../../lib/api';
import { getDefaultRestDays } from '../../lib/calculator';
import { formatCurrency, WEEKDAY_NAMES_SHORT } from '../../lib/dates';
import { exportBackupJson } from '../../lib/export';
import { normalizeAppData } from '../../lib/storage';

interface SettingsViewProps {
  data: AppData;
  theme: ThemeMode;
  user: AuthUser | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  onSetTheme: (mode: ThemeMode) => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onImportData: (imported: AppData) => void;
  onResetAllData: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onOpenGuide: () => void;
  onOpenAnalytics?: () => void;
  onSyncNow: () => void;
  onLogout: () => void;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onSignOutAllDevices: () => Promise<void>;
  onDeleteAccount: (password: string) => Promise<void>;
}

const CURRENCY_PRESETS = ['$', '£', '€', '¥', 'A$', 'C$'];

export function SettingsView({
  data,
  theme,
  user,
  syncStatus,
  lastSyncedAt,
  onSetTheme,
  onUpdateSettings,
  onImportData,
  onResetAllData,
  onOpenAuth,
  onOpenGuide,
  onOpenAnalytics,
  onSyncNow,
  onLogout,
  onChangePassword,
  onSignOutAllDevices,
  onDeleteAccount,
}: SettingsViewProps) {
  const [dailyMin, setDailyMin] = useState(String(data.settings.dailyMinimum));
  const [defaultRestDays, setDefaultRestDays] = useState<Weekday[]>(() =>
    getDefaultRestDays(data.settings)
  );
  const [weekStartsOn, setWeekStartsOn] = useState<0 | 1>(data.settings.weekStartsOn);
  const [currencySymbol, setCurrencySymbol] = useState(data.settings.currencySymbol);
  const [userName, setUserName] = useState(data.settings.userName ?? '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [securityPanel, setSecurityPanel] = useState<'none' | 'password' | 'delete'>('none');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [deletePw, setDeletePw] = useState('');
  const [securityBusy, setSecurityBusy] = useState(false);
  const [securityError, setSecurityError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const restDaysKey = getDefaultRestDays(data.settings).join(',');

  useEffect(() => {
    setDailyMin(String(data.settings.dailyMinimum));
    setDefaultRestDays(getDefaultRestDays(data.settings));
    setWeekStartsOn(data.settings.weekStartsOn);
    setCurrencySymbol(data.settings.currencySymbol);
    setUserName(data.settings.userName ?? '');
  }, [
    data.settings.dailyMinimum,
    restDaysKey,
    data.settings.weekStartsOn,
    data.settings.currencySymbol,
    data.settings.userName,
  ]);

  const workdays = 7 - defaultRestDays.length;
  const parsedDaily = Number.parseFloat(dailyMin);
  const validDaily = Number.isFinite(parsedDaily) && parsedDaily > 0 ? parsedDaily : 0;
  const computedWeekly = validDaily * workdays;

  function toggleDefaultRestDay(day: Weekday) {
    setDefaultRestDays((prev) => {
      if (prev.includes(day)) {
        return prev.filter((d) => d !== day);
      }
      if (prev.length >= 6) return prev;
      return [...prev, day].sort((a, b) => a - b);
    });
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    if (validDaily <= 0) return;
    onUpdateSettings({
      dailyMinimum: Math.round(validDaily * 100) / 100,
      workdaysPerWeek: workdays,
      defaultRestDays,
      defaultRestDay: defaultRestDays[0] ?? 0,
      weekStartsOn,
      currencySymbol: currencySymbol.trim() || '$',
      userName: userName.trim(),
      onboardingCompleted: true,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  }

  function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const normalized = normalizeAppData(parsed);
        onImportData(normalized);
        setDailyMin(String(normalized.settings.dailyMinimum));
        setDefaultRestDays(getDefaultRestDays(normalized.settings));
        setWeekStartsOn(normalized.settings.weekStartsOn);
        setCurrencySymbol(normalized.settings.currencySymbol);
        setUserName(normalized.settings.userName ?? '');
        setImportStatus('Backup restored successfully.');
      } catch {
        setImportStatus('Could not read backup file. Make sure it is valid JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setSecurityError('');
    if (newPw.length < 8) {
      setSecurityError('New password must be at least 8 characters.');
      return;
    }
    setSecurityBusy(true);
    try {
      await onChangePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setSecurityPanel('none');
    } catch (err) {
      setSecurityError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setSecurityBusy(false);
    }
  }

  async function handleDeleteAccountSubmit(e: FormEvent) {
    e.preventDefault();
    setSecurityError('');
    if (!deletePw) {
      setSecurityError('Enter your password to confirm deletion.');
      return;
    }
    setSecurityBusy(true);
    try {
      await onDeleteAccount(deletePw);
      setDeletePw('');
      setSecurityPanel('none');
    } catch (err) {
      setSecurityError(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setSecurityBusy(false);
    }
  }

  const totalLoggedDays = Object.values(data.days).filter((d) => d.entries.length > 0).length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <p className="text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]">
          Preferences & Data
        </p>
        <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-[#161B2E] sm:text-3xl dark:text-[#F2F5FA]">
          Settings
        </h1>
      </div>

      {/* Cloud Sync & Account */}
      <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-5 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                user
                  ? 'bg-[#CCEFEF] text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]'
                  : 'bg-[#F3F5F8] text-[#64708A] dark:bg-[#1F2537] dark:text-[#8E9AB2]'
              }`}
            >
              {syncStatus === 'offline' ? (
                <CloudOff className="h-5 w-5" />
              ) : (
                <Cloud className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                  Cloud Sync &amp; Account
                </h2>
                {user ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      syncStatus === 'synced'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-[#8CE3CB]'
                        : syncStatus === 'syncing'
                          ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                          : syncStatus === 'offline'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                    }`}
                  >
                    {syncStatus === 'synced'
                      ? 'Synced'
                      : syncStatus === 'syncing'
                        ? 'Syncing…'
                        : syncStatus === 'offline'
                          ? 'Offline (queued)'
                          : 'Sync paused'}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-[#F3F5F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#64708A] dark:bg-[#1F2537] dark:text-[#8E9AB2]">
                    Guest / Local Mode
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#64708A] dark:text-[#8E9AB2]">
                {user
                  ? `Signed in as ${user.email}${
                      lastSyncedAt
                        ? ` · Last synced ${new Date(lastSyncedAt).toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}`
                        : ''
                    }`
                  : 'Sign in or create a free account to keep your earnings synced across iPhone, Android, and desktop.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncStatus === 'syncing'}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200/80 bg-[#F5F7FA] px-4 text-xs font-semibold text-[#161B2E] transition hover:bg-[#ECEFF5] disabled:opacity-50 dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#283047]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  Sync Now
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50/60 px-4 text-xs font-semibold text-rose-700 transition hover:bg-rose-100/70 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300 dark:hover:bg-rose-500/20"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex h-10 items-center rounded-full border border-slate-200/80 bg-[#F5F7FA] px-4 text-xs font-semibold text-[#161B2E] transition hover:bg-[#ECEFF5] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#283047]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex h-10 items-center rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
                >
                  Create Account
                </button>
              </>
            )}
          </div>
        </div>

        {/* Account Security Controls (when signed in) */}
        {user && (
          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-[#242B40]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSecurityError('');
                  setSecurityPanel((prev) => (prev === 'password' ? 'none' : 'password'));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/80 bg-[#F5F7FA] px-3.5 text-xs font-semibold text-[#161B2E] transition hover:bg-[#ECEFF5] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#283047]"
              >
                <KeyRound className="h-3.5 w-3.5 opacity-75" />
                Change Password
              </button>

              <button
                type="button"
                disabled={securityBusy}
                onClick={() => {
                  setSecurityError('');
                  setSecurityBusy(true);
                  void onSignOutAllDevices()
                    .catch((err) =>
                      setSecurityError(
                        err instanceof Error ? err.message : 'Could not sign out all devices.'
                      )
                    )
                    .finally(() => setSecurityBusy(false));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/80 bg-[#F5F7FA] px-3.5 text-xs font-semibold text-[#161B2E] transition hover:bg-[#ECEFF5] disabled:opacity-50 dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#283047]"
              >
                <ShieldCheck className="h-3.5 w-3.5 opacity-75" />
                Sign Out All Devices
              </button>

              <button
                type="button"
                onClick={() => {
                  setSecurityError('');
                  setSecurityPanel((prev) => (prev === 'delete' ? 'none' : 'delete'));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50/60 px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100/70 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300 dark:hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Account
              </button>
            </div>

            {securityPanel === 'password' && (
              <form
                onSubmit={handlePasswordSubmit}
                className="mt-3 grid gap-2.5 rounded-2xl bg-[#F5F7FA] p-3.5 sm:grid-cols-3 dark:border dark:border-[#262E43] dark:bg-[#131826]"
              >
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Current password"
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-base text-[#161B2E] outline-none focus:border-[#1E2438] sm:text-xs dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="New password (8+ chars)"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-base text-[#161B2E] outline-none focus:border-[#1E2438] sm:text-xs dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]"
                />
                <button
                  type="submit"
                  disabled={securityBusy}
                  className="h-10 rounded-xl bg-[#1E2438] px-4 text-xs font-semibold text-white transition hover:bg-[#2B334E] disabled:opacity-50 dark:bg-[#8CE3CB] dark:text-[#141926]"
                >
                  {securityBusy ? 'Updating…' : 'Update Password'}
                </button>
              </form>
            )}

            {securityPanel === 'delete' && (
              <form
                onSubmit={handleDeleteAccountSubmit}
                className="mt-3 flex flex-col gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 sm:flex-row sm:items-center dark:border-rose-500/30 dark:bg-rose-500/10"
              >
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Confirm password to permanently delete account"
                  value={deletePw}
                  onChange={(e) => setDeletePw(e.target.value)}
                  className="h-10 flex-1 rounded-xl border border-rose-200 bg-white px-3 text-base text-[#161B2E] outline-none focus:border-rose-500 sm:text-xs dark:border-rose-500/30 dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-rose-400 dark:focus:bg-[#242C42]"
                />
                <button
                  type="submit"
                  disabled={securityBusy}
                  className="h-10 rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                >
                  {securityBusy ? 'Deleting…' : 'Permanently Delete'}
                </button>
              </form>
            )}

            {securityError && (
              <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-300">
                {securityError}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Appearance Theme Switcher */}
      <section className="surface-card flex flex-col gap-3 rounded-[24px] border border-slate-200/70 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        <div>
          <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">Appearance</h2>
          <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
            Switch between soft pastel Light mode and deep navy Dark mode
          </p>
        </div>

        <div className="inline-flex self-start rounded-full bg-[#F3F5F8] p-1 sm:self-auto dark:bg-[#1F2537]">
          <button
            type="button"
            onClick={() => onSetTheme('light')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              theme === 'light'
                ? 'bg-white text-[#161B2E] shadow-xs'
                : 'text-[#64708A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            Light
          </button>
          <button
            type="button"
            onClick={() => onSetTheme('dark')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              theme === 'dark'
                ? 'bg-[#8CE3CB] text-[#141926] shadow-xs'
                : 'text-[#64708A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            Dark
          </button>
        </div>
      </section>

      {/* Targets & Schedule Settings */}
      <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-5 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#161B2E] sm:text-lg dark:text-[#F2F5FA]">
              Targets & Schedule
            </h2>
            <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
              Configure your daily minimum, weekly schedule, and usual days off
            </p>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-[#CCEFEF] px-4 py-2.5 text-[#161B2E] sm:block sm:text-right dark:border dark:border-[#274B52] dark:bg-[#193338] dark:text-[#F2F5FA]">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#155E63] dark:text-[#8CE3CB]">
              Weekly Minimum Target
            </p>
            <p className="text-lg font-bold tabular-nums">
              {formatCurrency(computedWeekly, currencySymbol || '$')}
              <span className="ml-1 text-xs font-medium opacity-70">/ wk</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="display-name-input"
              className="block text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]"
            >
              First Name (optional, shown in greeting)
            </label>
            <input
              id="display-name-input"
              type="text"
              placeholder="e.g., Alex"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200/90 bg-[#F5F7FA] px-4 text-base text-[#161B2E] outline-none placeholder:text-[#8B97AE] focus:border-[#1E2438] focus:bg-white dark:focus:bg-[#242C42] sm:max-w-xs sm:text-sm dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:placeholder:text-[#6E7A94] dark:focus:border-[#8CE3CB]"
            />
          </div>

          {/* Usual Days Off Multi-Select */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]">
                Usual Days Off (tap any — 0, 1, 2, or more)
              </span>
              <span className="rounded-full bg-[#F3F5F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#161B2E] tabular-nums dark:bg-[#1F2537] dark:text-[#8CE3CB]">
                {workdays} {workdays === 1 ? 'workday' : 'workdays'}/wk ·{' '}
                {defaultRestDays.length === 0
                  ? 'no days off'
                  : `${defaultRestDays.length} ${defaultRestDays.length === 1 ? 'day' : 'days'} off`}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                { label: 'Sun off (6d)', days: [0] as Weekday[] },
                { label: 'Sat & Sun off (5d)', days: [0, 6] as Weekday[] },
                { label: 'No days off (7d)', days: [] as Weekday[] },
              ].map((preset) => {
                const active =
                  preset.days.length === defaultRestDays.length &&
                  preset.days.every((d, i) => defaultRestDays[i] === d);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDefaultRestDays(preset.days)}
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

            <div className="mt-2.5 grid max-w-md grid-cols-7 gap-1.5">
              {WEEKDAY_NAMES_SHORT.map((name, idx) => {
                const weekday = idx as Weekday;
                const active = defaultRestDays.includes(weekday);
                const disabled = !active && defaultRestDays.length >= 6;
                return (
                  <button
                    key={name}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => toggleDefaultRestDay(weekday)}
                    className={`flex h-11 flex-col items-center justify-center rounded-2xl text-xs font-semibold transition disabled:opacity-40 ${
                      active
                        ? 'bg-[#1E2438] text-white shadow-xs dark:bg-[#8CE3CB] dark:text-[#141926]'
                        : 'bg-[#F3F5F8] text-[#4C5870] hover:bg-[#E7EBF2] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]'
                    }`}
                  >
                    <span>{name}</span>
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
            <p className="mt-1.5 text-xs text-[#7B879E] dark:text-[#7E8BA3]">
              You can also toggle any individual day on or off for a specific week on the Today tab.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
            <div>
              <label
                htmlFor="daily-min-input"
                className="block text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]"
              >
                Daily Minimum Target
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-base font-bold text-[#7B879E] dark:text-[#7E8BA3]">
                  {currencySymbol || '$'}
                </span>
                <input
                  id="daily-min-input"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="decimal"
                  value={dailyMin}
                  onChange={(e) => setDailyMin(e.target.value)}
                  className="h-11 w-full rounded-2xl border border-slate-200/90 bg-[#F5F7FA] pl-9 pr-4 text-base font-bold text-[#161B2E] tabular-nums outline-none focus:border-[#1E2438] focus:bg-white dark:focus:bg-[#242C42] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                />
              </div>
              <p className="mt-1 text-xs text-[#7B879E] dark:text-[#7E8BA3]">
                Default is {currencySymbol || '$'}300/day. Changes apply from today forward so past
                reports stay accurate.
              </p>
            </div>

            <div>
              <label
                htmlFor="week-start-select"
                className="block text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]"
              >
                Week Starts On
              </label>
              <select
                id="week-start-select"
                value={weekStartsOn}
                onChange={(e) => setWeekStartsOn(Number(e.target.value) as 0 | 1)}
                className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200/90 bg-[#F5F7FA] px-4 text-base font-semibold text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:focus:bg-[#242C42] sm:text-sm dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
              >
                <option value={1}>Monday (Mon – Sun)</option>
                <option value={0}>Sunday (Sun – Sat)</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]">
              Currency Symbol
            </span>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {CURRENCY_PRESETS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setCurrencySymbol(sym)}
                  className={`min-h-[38px] rounded-full border px-4 py-1.5 text-sm font-bold transition ${
                    currencySymbol === sym
                      ? 'border-[#1E2438] bg-[#1E2438] text-white dark:border-[#8CE3CB] dark:bg-[#8CE3CB] dark:text-[#141926]'
                      : 'border-slate-200/80 bg-[#F5F7FA] text-[#39455E] hover:bg-[#ECEFF5] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]'
                  }`}
                >
                  {sym}
                </button>
              ))}
              <input
                type="text"
                maxLength={4}
                value={currencySymbol}
                onChange={(e) => setCurrencySymbol(e.target.value)}
                aria-label="Custom currency symbol"
                className="h-[38px] w-16 rounded-full border border-slate-200/90 bg-[#F5F7FA] px-2.5 text-center text-base font-bold text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:focus:bg-[#242C42] sm:text-sm dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1E2438] px-6 text-sm font-semibold text-white transition hover:bg-[#2B334E] sm:w-auto dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
            >
              <Save className="h-4 w-4" />
              Save Settings
            </button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#11684E] dark:text-[#8CE3CB]">
                <Check className="h-4 w-4" />
                Settings saved
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Data, Backups & Demo Mode */}
      <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-5 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        <div className="flex items-center gap-2.5">
          <Database className="h-5 w-5 shrink-0 text-[#64708A] dark:text-[#8E9AB2]" />
          <div>
            <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              Data & Backups
            </h2>
            <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
              {user
                ? `Synced to cloud & cached offline (${totalLoggedDays} ${
                    totalLoggedDays === 1 ? 'day' : 'days'
                  } with logged earnings)`
                : `Stored privately in your browser (${totalLoggedDays} ${
                    totalLoggedDays === 1 ? 'day' : 'days'
                  } with logged earnings)`}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => exportBackupJson(data)}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-[#F5F7FA] px-4 py-3 text-sm font-semibold text-[#161B2E] transition hover:bg-[#ECEFF5] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#283047]"
          >
            <Download className="h-4 w-4 opacity-70" />
            Download JSON Backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-[#F5F7FA] px-4 py-3 text-sm font-semibold text-[#161B2E] transition hover:bg-[#ECEFF5] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#283047]"
          >
            <Upload className="h-4 w-4 opacity-70" />
            Restore JSON Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-rose-200/80 bg-rose-50/60 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100/70 sm:col-span-2 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300 dark:hover:bg-rose-500/20"
            >
              <RotateCcw className="h-4 w-4" />
              Clear All Logged Data
            </button>
          ) : (
            <div className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2 sm:col-span-2 dark:border-rose-500/40 dark:bg-rose-500/15">
              <span className="flex-1 text-xs font-semibold text-rose-800 dark:text-rose-200">
                Erase all days?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmReset(false);
                }}
                className="rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:bg-[#1F2537] dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {importStatus && (
          <p className="mt-3 text-xs font-semibold text-[#161B2E] dark:text-[#F2F5FA]">
            {importStatus}
          </p>
        )}
      </section>

      {/* Owner Growth & Retention Analytics (only shown to admin accounts) */}
      {onOpenAnalytics && (
        <section className="surface-card flex flex-col gap-3 rounded-[24px] border border-[#B4E4E5] bg-[#E9F8F8]/70 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 dark:border-[#274B52] dark:bg-[#193338]/80">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1E2438] text-[#8CE3CB] dark:bg-[#8CE3CB] dark:text-[#141926]">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                Owner Growth &amp; Retention Analytics
              </h2>
              <p className="mt-0.5 text-xs text-[#155E63] dark:text-[#9FD3D7]">
                Live Railway Postgres dashboard: signups, activation rate, and 5+ day retained users
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAnalytics}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white transition hover:bg-[#2B334E] sm:self-auto dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
          >
            <span>Open Analytics</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      )}

      {/* User Guide & How Calculations Work */}
      <section className="surface-card flex flex-col gap-3 rounded-[24px] border border-slate-200/70 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#CCEFEF] text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              User Guide &amp; How Numbers Work
            </h2>
            <p className="mt-0.5 text-xs text-[#64708A] dark:text-[#8E9AB2]">
              See exact formulas for Week, Unmade, Net balance, Weekly pace, multi-day-off
              schedules, and cloud sync.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenGuide}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-slate-200/80 bg-[#F5F7FA] px-4 text-xs font-semibold text-[#161B2E] transition hover:bg-[#ECEFF5] sm:self-auto dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#283047]"
        >
          <span>Open Guide</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </section>

      {/* Install as PWA */}
      <section className="rounded-[24px] border border-[#2A334B] bg-[#20273C] p-5 text-white shadow-xs sm:p-6 dark:bg-[#193338] dark:border-[#274B52]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#8CE3CB]/20 text-[#8CE3CB]">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold">Install as an App (PWA)</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Receiptzy works offline and can be installed directly to your phone or
              desktop:
            </p>
            <ul className="mt-2.5 space-y-1 text-xs text-slate-300">
              <li>
                <strong className="text-white">iPhone / iPad (Safari):</strong> Tap Share →{' '}
                <em>Add to Home Screen</em>
              </li>
              <li>
                <strong className="text-white">Android (Chrome):</strong> Tap Menu →{' '}
                <em>Install app</em>
              </li>
              <li>
                <strong className="text-white">Desktop (Chrome / Edge):</strong> Click the Install
                icon in the address bar
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
