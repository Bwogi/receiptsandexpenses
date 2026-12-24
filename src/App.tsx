import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarRange,
  Camera,
  Cloud,
  CloudOff,
  Flame,
  LayoutGrid,
  Moon,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  Share2,
  Sun,
  TrendingUp,
} from 'lucide-react';
import type { AppSettings, ReceiptRecord, WeekSummary } from './types';
import {
  computeAllTimeSummary,
  computeDaySummary,
  computeMonthSummary,
  computeWeekSummary,
  computeWorkdayStreak,
  getYesterdayCheckIn,
} from './lib/calculator';
import {
  formatCurrency,
  getWeekStartKey,
  MONTH_NAMES,
  parseDateKey,
  WEEKDAY_NAMES_FULL,
} from './lib/dates';
import { useAuthSync } from './hooks/useAuthSync';
import { useIncomeStore } from './hooks/useIncomeStore';
import { useTheme } from './hooks/useTheme';
import { useTodayKey } from './hooks/useTodayKey';
import { AuthModal } from './components/auth/AuthModal';
import { LandingPage } from './components/landing/LandingPage';
import { SetupWizard } from './components/onboarding/SetupWizard';
import { LogIncomeModal } from './components/tracker/LogIncomeModal';
import { TodayTracker } from './components/tracker/TodayTracker';
import { YesterdayCheckInBanner } from './components/tracker/YesterdayCheckInBanner';
import { BrandLogo } from './components/ui/BrandLogo';
import { Toast } from './components/ui/Toast';

const WeeklyReport = lazy(() =>
  import('./components/reports/WeeklyReport').then((m) => ({ default: m.WeeklyReport }))
);
const MonthlyReport = lazy(() =>
  import('./components/reports/MonthlyReport').then((m) => ({ default: m.MonthlyReport }))
);
const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const GuideView = lazy(() =>
  import('./components/docs/GuideView').then((m) => ({ default: m.GuideView }))
);
const AnalyticsView = lazy(() =>
  import('./components/admin/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const ShareWinModal = lazy(() =>
  import('./components/share/ShareWinModal').then((m) => ({ default: m.ShareWinModal }))
);
const ReceiptsView = lazy(() =>
  import('./components/receipts/ReceiptsView').then((m) => ({ default: m.ReceiptsView }))
);
const ScanReceiptModal = lazy(() =>
  import('./components/receipts/ScanReceiptModal').then((m) => ({ default: m.ScanReceiptModal }))
);

function TabFallback() {
  return (
    <div className="flex min-h-[240px] items-center justify-center rounded-[24px] border border-slate-200/70 bg-white/80 text-xs font-semibold text-[#64708A] dark:border-[#262E43] dark:bg-[#171C2B]/80 dark:text-[#8E9AB2]">
      Loading…
    </div>
  );
}

type TabKey = 'today' | 'receipts' | 'weekly' | 'monthly' | 'settings' | 'guide' | 'analytics';

const PRIMARY_NAV: Array<{
  key: TabKey;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutGrid;
}> = [
  { key: 'today', label: 'Today', mobileLabel: 'Today', icon: LayoutGrid },
  { key: 'receipts', label: 'Receipts & Expenses', mobileLabel: 'Receipts', icon: Receipt },
  { key: 'weekly', label: 'Weekly Report', mobileLabel: 'Weekly', icon: BarChart3 },
  { key: 'monthly', label: 'Monthly Report', mobileLabel: 'Monthly', icon: CalendarRange },
  { key: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

function getTimeGreeting(name?: string): string {
  const hour = new Date().getHours();
  const base = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const cleanName = name?.trim();
  return cleanName ? `${base}, ${cleanName}` : base;
}

export function App() {
  const todayKey = useTodayKey();
  const todayDate = parseDateKey(todayKey);
  const { theme, setTheme, toggleTheme } = useTheme();

  const {
    data,
    hasAnyData,
    toast,
    showToast,
    dismissToast,
    undoLastAction,
    addEntry,
    updateEntry,
    deleteEntry,
    addReceipt,
    updateReceipt,
    deleteReceipt,
    setWeekRestDay,
    toggleExcusedDay,
    dismissCheckIn,
    setDayTargetOverride,
    updateSettings,
    completeOnboarding,
    importData,
    hydrateFromCloud,
    clearLocalSession,
    resetAllData,
  } = useIncomeStore(todayKey);

  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    if (typeof window !== 'undefined' && (window.location.hash === '#guide' || window.location.hash === '#docs')) {
      return 'guide';
    }
    return 'today';
  });
  const [viewMode, setViewMode] = useState<'landing' | 'app' | 'guide'>(() => {
    if (typeof window !== 'undefined') {
      if (window.location.hash === '#guide' || window.location.hash === '#docs') {
        return hasAnyData || data.settings.onboardingCompleted ? 'app' : 'guide';
      }
      if (window.location.hash === '#app') return 'app';
      if (window.location.hash === '#landing') return 'landing';
    }
    return hasAnyData || data.settings.onboardingCompleted ? 'app' : 'landing';
  });

  const handleAutoRestoreSession = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      (window.location.hash === '#landing' ||
        window.location.hash === '#guide' ||
        window.location.hash === '#docs')
    ) {
      return;
    }
    setViewMode('app');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#app');
    }
  }, []);

  const handleSignedOutClearLocal = useCallback(() => {
    clearLocalSession();
    setActiveTab('today');
    setViewMode('landing');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#landing');
    }
  }, [clearLocalSession]);

  const handleNotify = useCallback(
    (msg: string) => showToast(msg, false),
    [showToast]
  );

  const {
    user,
    syncStatus,
    lastSyncedAt,
    register,
    login,
    logout,
    syncNow,
    changePassword,
    signOutAllDevices,
    deleteMyAccount,
  } = useAuthSync({
    data,
    onHydrateCloudData: hydrateFromCloud,
    onAutoRestoreSession: handleAutoRestoreSession,
    onSignedOutClearLocal: handleSignedOutClearLocal,
    onNotify: handleNotify,
  });

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [pendingAuthDaily, setPendingAuthDaily] = useState<number | undefined>(undefined);

  useEffect(() => {
    function syncHash() {
      if (window.location.hash === '#landing') setViewMode('landing');
      else if (window.location.hash === '#guide' || window.location.hash === '#docs') {
        if (hasAnyData || data.settings.onboardingCompleted) {
          setViewMode('app');
          setActiveTab('guide');
        } else {
          setViewMode('guide');
        }
      } else if (window.location.hash === '#app') {
        setViewMode('app');
        setActiveTab((prev) => (prev === 'guide' ? 'today' : prev));
      }
    }
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [hasAnyData, data.settings.onboardingCompleted]);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [logModalDate, setLogModalDate] = useState<string | null>(null);
  const [scanModalState, setScanModalState] = useState<{
    open: boolean;
    dateKey?: string;
    editing?: ReceiptRecord | null;
    mode?: 'capture' | 'sample' | 'manual';
  }>({ open: false });
  const [shareWeekTarget, setShareWeekTarget] = useState<WeekSummary | null>(null);
  const [reportWeekStart, setReportWeekStart] = useState<string>(() =>
    getWeekStartKey(todayKey, data.settings.weekStartsOn)
  );
  const [reportMonth, setReportMonth] = useState<{ year: number; month: number }>({
    year: todayDate.getFullYear(),
    month: todayDate.getMonth(),
  });

  const currentWeekStartKey = useMemo(
    () => getWeekStartKey(todayKey, data.settings.weekStartsOn),
    [todayKey, data.settings.weekStartsOn]
  );

  const selectedWeekStartKey = useMemo(
    () => getWeekStartKey(selectedDate, data.settings.weekStartsOn),
    [selectedDate, data.settings.weekStartsOn]
  );

  const selectedDaySummary = useMemo(
    () => computeDaySummary(selectedDate, data, todayKey),
    [selectedDate, data, todayKey]
  );

  const trackerWeekSummary = useMemo(
    () => computeWeekSummary(selectedWeekStartKey, data, todayKey),
    [selectedWeekStartKey, data, todayKey]
  );

  const reportWeekSummary = useMemo(
    () => computeWeekSummary(reportWeekStart, data, todayKey),
    [reportWeekStart, data, todayKey]
  );

  const reportMonthSummary = useMemo(
    () => computeMonthSummary(reportMonth.year, reportMonth.month, data, todayKey),
    [reportMonth.year, reportMonth.month, data, todayKey]
  );

  const currentWeekLive = useMemo(
    () => computeWeekSummary(currentWeekStartKey, data, todayKey),
    [currentWeekStartKey, data, todayKey]
  );

  const todayLive = useMemo(
    () => computeDaySummary(todayKey, data, todayKey),
    [todayKey, data]
  );

  const workdayStreak = useMemo(
    () => computeWorkdayStreak(data, todayKey),
    [data, todayKey]
  );

  const yesterdayCheckIn = useMemo(
    () => getYesterdayCheckIn(data, todayKey),
    [data, todayKey]
  );

  const allTimeSummary = useMemo(
    () => computeAllTimeSummary(data, todayKey),
    [data, todayKey]
  );

  const modalDaySummary = useMemo(
    () => computeDaySummary(logModalDate ?? selectedDate, data, todayKey),
    [logModalDate, selectedDate, data, todayKey]
  );

  function handleUpdateSettings(settings: AppSettings) {
    updateSettings(settings);
    setReportWeekStart(getWeekStartKey(selectedDate, settings.weekStartsOn));
  }

  function handleLaunchApp(chosenDailyMinimum?: number) {
    const nextDaily =
      typeof chosenDailyMinimum === 'number' && chosenDailyMinimum > 0
        ? chosenDailyMinimum
        : data.settings.dailyMinimum;

    if (!hasAnyData) {
      updateSettings({
        ...data.settings,
        dailyMinimum: nextDaily,
        onboardingCompleted: false,
      });
    } else if (nextDaily !== data.settings.dailyMinimum) {
      updateSettings({
        ...data.settings,
        dailyMinimum: nextDaily,
        onboardingCompleted: true,
      });
    }

    setViewMode('app');
    setActiveTab('today');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#app');
    }
  }

  function handleLaunchReceipts() {
    if (!data.settings.onboardingCompleted) {
      updateSettings({
        ...data.settings,
        onboardingCompleted: true,
      });
    }
    setViewMode('app');
    setActiveTab('receipts');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#app');
    }
  }

  function handleOpenLanding() {
    setViewMode('landing');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#landing');
    }
  }

  function handleOpenGuide() {
    if (viewMode === 'app' && !showOnboarding) {
      setActiveTab('guide');
    } else {
      setViewMode('guide');
    }
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#guide');
    }
  }

  function handleEditDayFromReport(dateKey: string) {
    setSelectedDate(dateKey);
    setActiveTab('today');
  }

  function handleJumpToWeekFromMonth(weekStartKey: string) {
    setReportWeekStart(weekStartKey);
    setActiveTab('weekly');
  }

  function handleOpenLogModal(dateKey?: string) {
    const targetDate = dateKey ?? (activeTab === 'today' ? selectedDate : todayKey);
    setSelectedDate(targetDate);
    setLogModalDate(targetDate);
  }

  function handleOpenScanReceipt(
    options?: { dateKey?: string; mode?: 'capture' | 'sample' | 'manual'; editing?: ReceiptRecord | null }
  ) {
    setScanModalState({
      open: true,
      dateKey: options?.dateKey ?? (activeTab === 'today' ? selectedDate : todayKey),
      mode: options?.mode ?? 'capture',
      editing: options?.editing ?? null,
    });
  }

  function handleOpenAuth(mode: 'login' | 'register' = 'login', preferredDaily?: number) {
    setPendingAuthDaily(preferredDaily);
    setAuthModalMode(mode);
  }

  async function handleLoginSubmit(email: string, password: string) {
    const { hasCloudData } = await login(email, password);
    setPendingAuthDaily(undefined);
    if (viewMode === 'landing' || hasCloudData) {
      setViewMode('app');
      setActiveTab('today');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '#app');
      }
    }
  }

  async function handleRegisterSubmit(email: string, password: string, displayName?: string) {
    await register(email, password, displayName, pendingAuthDaily);
    setPendingAuthDaily(undefined);
    if (viewMode === 'landing') {
      setViewMode('app');
      setActiveTab('today');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '#app');
      }
    }
  }

  const { currencySymbol: cur, dailyMinimum, workdaysPerWeek } = data.settings;
  const formattedTopDate = `${WEEKDAY_NAMES_FULL[todayDate.getDay()]} ${todayDate.getDate()} ${MONTH_NAMES[todayDate.getMonth()]}`;
  const formattedTopDateShort = `${WEEKDAY_NAMES_FULL[todayDate.getDay()].slice(0, 3)}, ${MONTH_NAMES[todayDate.getMonth()].slice(0, 3)} ${todayDate.getDate()}`;
  const showOnboarding = !data.settings.onboardingCompleted && !hasAnyData;

  const authModalElement = (
    <AuthModal
      isOpen={authModalMode !== null}
      initialMode={authModalMode ?? 'login'}
      defaultName={user ? data.settings.userName || user.displayName || '' : ''}
      onClose={() => {
        setAuthModalMode(null);
        setPendingAuthDaily(undefined);
      }}
      onLogin={handleLoginSubmit}
      onRegister={handleRegisterSubmit}
    />
  );

  if (viewMode === 'guide') {
    return (
      <div className="min-h-screen bg-[#F3F5F8] text-[#161B2E] transition-colors duration-200 dark:bg-[#0D111C] dark:text-[#F2F5FA]">
        <Suspense fallback={<TabFallback />}>
          <GuideView
            currency={cur}
            dailyMinimum={dailyMinimum}
            workdaysPerWeek={workdaysPerWeek}
            standalone
            onBackToApp={() => handleLaunchApp()}
          />
        </Suspense>
        <footer className="pb-6 text-center text-xs text-[#7B879E] dark:text-[#6E7A94]">
          <button
            type="button"
            onClick={handleOpenLanding}
            className="font-semibold hover:text-[#161B2E] hover:underline dark:hover:text-[#F2F5FA]"
          >
            Receiptzy
          </button>{' '}
          · Property of Odelabs LLC
        </footer>
        {authModalElement}
        <Toast toast={toast} onUndo={undoLastAction} onDismiss={dismissToast} />
      </div>
    );
  }

  if (viewMode === 'landing') {
    return (
      <>
        <LandingPage
          theme={theme}
          currency={cur}
          initialDailyMinimum={dailyMinimum}
          hasExistingData={hasAnyData}
          user={user}
          onToggleTheme={toggleTheme}
          onLaunchApp={handleLaunchApp}
          onLaunchReceipts={handleLaunchReceipts}
          onOpenAuth={handleOpenAuth}
          onOpenGuide={handleOpenGuide}
        />
        {authModalElement}
        <Toast toast={toast} onUndo={undoLastAction} onDismiss={dismissToast} />
      </>
    );
  }

  // Dedicated 15-second setup screen before entering the daily tracker
  if (showOnboarding) {
    return (
      <>
        <SetupWizard
          settings={data.settings}
          theme={theme}
          user={user}
          onToggleTheme={toggleTheme}
          onBackToLanding={handleOpenLanding}
          onOpenAuth={(mode = 'login') => handleOpenAuth(mode)}
          onComplete={completeOnboarding}
        />
        {authModalElement}
        <Toast toast={toast} onUndo={undoLastAction} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F3F5F8] pb-28 transition-colors duration-200 md:pb-10 dark:bg-[#0D111C]">
      <div className="mx-auto flex max-w-[1380px] gap-5 px-3.5 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-4 md:gap-7 md:px-6">
        {/* Desktop Slim Left Navy Pill Rail */}
        <aside className="no-print sticky top-4 hidden h-[calc(100vh-2rem)] shrink-0 flex-col items-center gap-4 md:flex">
          <button
            type="button"
            onClick={handleOpenLanding}
            title="Receiptzy — Overview"
            aria-label="Receiptzy overview"
            className="flex h-[54px] w-[54px] items-center justify-center overflow-hidden rounded-full bg-[#1D2437] shadow-md transition hover:scale-[1.03] dark:ring-1 dark:ring-white/10"
          >
            <BrandLogo className="h-[46px] w-[46px]" />
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex flex-1 flex-col items-center justify-between rounded-[34px] bg-[#22293F] px-2.5 py-4 shadow-lg dark:bg-[#1B2234]"
          >
            <div className="flex flex-col items-center gap-2.5">
              {PRIMARY_NAV.slice(0, 4).map(({ key, label, icon: Icon }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    title={label}
                    aria-label={label}
                    className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                      active
                        ? 'bg-[#8CE3CB] text-[#182032] shadow-md shadow-[#8CE3CB]/25'
                        : 'text-[#8C98B5] hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#8C98B5] transition hover:bg-white/8 hover:text-white"
              >
                {theme === 'dark' ? (
                  <Sun className="h-[18px] w-[18px]" />
                ) : (
                  <Moon className="h-[18px] w-[18px]" />
                )}
              </button>

              {user?.isAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('analytics')}
                  title="Owner Growth & Retention"
                  aria-label="Growth and Retention Analytics"
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                    activeTab === 'analytics'
                      ? 'bg-[#8CE3CB] text-[#182032] shadow-md shadow-[#8CE3CB]/25'
                      : 'text-[#8C98B5] hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <TrendingUp className="h-5 w-5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('guide')}
                title="User Guide & Math"
                aria-label="User Guide"
                className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                  activeTab === 'guide'
                    ? 'bg-[#8CE3CB] text-[#182032] shadow-md shadow-[#8CE3CB]/25'
                    : 'text-[#8C98B5] hover:bg-white/8 hover:text-white'
                }`}
              >
                <BookOpen className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                title="Settings"
                aria-label="Settings"
                className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                  activeTab === 'settings'
                    ? 'bg-[#8CE3CB] text-[#182032] shadow-md shadow-[#8CE3CB]/25'
                    : 'text-[#8C98B5] hover:bg-white/8 hover:text-white'
                }`}
              >
                <Settings className="h-5 w-5" />
              </button>

              <div
                title={`Target: ${formatCurrency(dailyMinimum, cur)}/day`}
                className="mt-1 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-[11px] font-bold text-[#8CE3CB] tabular-nums"
              >
                {workdaysPerWeek}d
              </div>
            </div>
          </nav>
        </aside>

        {/* Right Main Content Column */}
        <div className="min-w-0 flex-1">
          {/* Top Utility Bar */}
          <header className="no-print mb-5 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={handleOpenLanding}
                aria-label="Receiptzy overview"
                className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1D2437] md:hidden dark:ring-1 dark:ring-white/10"
              >
                <BrandLogo className="h-7 w-7" />
              </button>
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 dark:bg-[#8CE3CB]" />
              <span className="truncate text-xs font-medium text-[#54607A] sm:hidden dark:text-[#98A4BC]">
                {formattedTopDateShort}
              </span>
              <span className="hidden truncate text-sm font-medium text-[#54607A] sm:inline dark:text-[#98A4BC]">
                {formattedTopDate}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              {user ? (
                <button
                  type="button"
                  onClick={() =>
                    syncStatus === 'error' || syncStatus === 'offline'
                      ? void syncNow()
                      : setActiveTab('settings')
                  }
                  title={`Signed in as ${user.email}`}
                  aria-label={
                    syncStatus === 'syncing'
                      ? 'Syncing'
                      : syncStatus === 'offline'
                        ? 'Offline'
                        : syncStatus === 'error'
                          ? 'Retry sync'
                          : 'Synced'
                  }
                  className="inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-full border border-slate-300/80 bg-white text-xs font-semibold text-[#1E2438] shadow-xs transition hover:bg-slate-50 sm:h-10 sm:w-auto sm:px-3 dark:border-[#343E57] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#20273B]"
                >
                  {syncStatus === 'syncing' ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-sky-600 dark:text-sky-300" />
                  ) : syncStatus === 'offline' ? (
                    <CloudOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-[#8CE3CB]" />
                  )}
                  <span className="hidden whitespace-nowrap sm:inline">
                    {syncStatus === 'syncing'
                      ? 'Syncing'
                      : syncStatus === 'offline'
                        ? 'Offline'
                        : syncStatus === 'error'
                          ? 'Retry sync'
                          : 'Synced'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalMode('login')}
                  title="Sign in to sync across devices"
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-300/80 bg-white px-2.5 text-xs font-semibold text-[#1E2438] shadow-xs transition hover:bg-slate-50 sm:h-10 sm:px-3.5 dark:border-[#343E57] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#20273B]"
                >
                  <Cloud className="h-3.5 w-3.5 shrink-0 text-[#54607A] dark:text-[#8CE3CB]" />
                  <span>Sign in</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-300/80 bg-white text-[#1E2438] shadow-xs transition hover:bg-slate-50 sm:h-10 sm:w-10 dark:border-[#343E57] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#20273B]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => handleOpenScanReceipt()}
                title="Scan or add a receipt"
                className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-full border border-[#1B7A7E]/35 bg-[#E9F8F8] px-2.5 text-xs font-semibold text-[#155E63] shadow-xs transition hover:bg-[#D8F2F2] sm:h-10 sm:gap-1.5 sm:px-3.5 dark:border-[#274B52] dark:bg-[#193338] dark:text-[#8CE3CB] dark:hover:bg-[#214249]"
              >
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Scan</span>
                <span className="hidden sm:inline">Scan receipt</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenLogModal()}
                className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-full bg-[#1E2438] px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-[#2B334E] sm:h-10 sm:gap-1.5 sm:px-4 dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Log</span>
                <span className="hidden sm:inline">Log income</span>
              </button>
            </div>
          </header>

          {/* Greeting, Streak Pill & Action Strip */}
          {activeTab === 'today' && (
            <div className="no-print mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold tracking-tight text-[#161B2E] sm:text-[32px] dark:text-[#F2F5FA]">
                    {getTimeGreeting(user ? data.settings.userName || user.displayName : undefined)}
                  </h1>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => handleOpenAuth('register')}
                      title="Sign in or create an account to sync across devices"
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#54607A] transition hover:border-[#1B7A7E]/50 hover:text-[#161B2E] dark:border-[#2A3248] dark:bg-[#171C2B] dark:text-[#98A4BC] dark:hover:border-[#8CE3CB]/50 dark:hover:text-[#F2F5FA]"
                    >
                      <Cloud className="h-3 w-3 text-[#1B7A7E] dark:text-[#8CE3CB]" />
                      Guest · Sync to cloud
                    </button>
                  )}
                  {workdayStreak > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F9E6BE] px-3 py-1 text-xs font-bold text-[#8A5300] tabular-nums dark:border dark:border-[#5D4C2D] dark:bg-[#3A3122] dark:text-[#F7CE76]">
                      <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      {workdayStreak}-day streak
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#64708A] sm:text-sm dark:text-[#8E9AB2]">
                  {currentWeekLive.daysHit} of {currentWeekLive.workdaysTotal} workdays hit ·{' '}
                  {todayLive.isRestDay
                    ? 'Today is your scheduled rest day'
                    : todayLive.isExcusedDay
                      ? 'Today is marked as an excused day off'
                      : todayLive.todayRemaining > 0
                        ? `${formatCurrency(todayLive.todayRemaining, cur)} left for today’s ${formatCurrency(dailyMinimum, cur)} minimum`
                        : `Today’s ${formatCurrency(dailyMinimum, cur)} minimum complete`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShareWeekTarget(trackerWeekSummary)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-[#161B2E] shadow-xs transition hover:bg-slate-50 dark:border-[#2A3248] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#1F2537]"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#1B7A7E] dark:text-[#8CE3CB]" />
                  Share week
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReportWeekStart(selectedWeekStartKey);
                    setActiveTab('weekly');
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-4 text-xs font-semibold text-[#161B2E] shadow-xs transition hover:bg-slate-50 dark:border-[#2A3248] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#1F2537]"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Weekly report
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const dt = parseDateKey(selectedDate);
                    setReportMonth({ year: dt.getFullYear(), month: dt.getMonth() });
                    setActiveTab('monthly');
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
                >
                  <CalendarRange className="h-3.5 w-3.5" />
                  Monthly report
                </button>
              </div>
            </div>
          )}

          {/* Yesterday Check-In Nudge (prevents forgotten unlogged days) */}
          {activeTab === 'today' && yesterdayCheckIn && (
            <YesterdayCheckInBanner
              yesterday={yesterdayCheckIn}
              onLogYesterday={(dateKey) => handleOpenLogModal(dateKey)}
              onMakeDayOff={setWeekRestDay}
              onDismiss={dismissCheckIn}
            />
          )}

          {/* Main Active View */}
          <main>
            {activeTab === 'today' && (
              <TodayTracker
                data={data}
                todayKey={todayKey}
                selectedDate={selectedDate}
                selectedDay={selectedDaySummary}
                weekSummary={trackerWeekSummary}
                onSelectDate={setSelectedDate}
                onOpenLogModal={() => handleOpenLogModal(selectedDate)}
                onOpenScanReceipt={(dateKey) => handleOpenScanReceipt({ dateKey })}
                onOpenReceiptsVault={() => setActiveTab('receipts')}
                onAddEntry={addEntry}
                onUpdateEntry={updateEntry}
                onDeleteEntry={deleteEntry}
                onSetWeekRestDay={setWeekRestDay}
                onToggleExcusedDay={toggleExcusedDay}
                onChangeDailyMinimum={(newMin) => {
                  if (selectedDate === todayKey) {
                    handleUpdateSettings({ ...data.settings, dailyMinimum: newMin });
                  } else {
                    setDayTargetOverride(selectedDate, newMin);
                  }
                }}
                onJumpToReports={(tab) => {
                  if (tab === 'weekly') {
                    setReportWeekStart(selectedWeekStartKey);
                  } else {
                    const dt = parseDateKey(selectedDate);
                    setReportMonth({ year: dt.getFullYear(), month: dt.getMonth() });
                  }
                  setActiveTab(tab);
                }}
              />
            )}

            {activeTab === 'receipts' && (
              <Suspense fallback={<TabFallback />}>
                <ReceiptsView
                  data={data}
                  todayKey={todayKey}
                  onOpenScan={(mode = 'capture') => handleOpenScanReceipt({ mode })}
                  onEditReceipt={(receipt) => handleOpenScanReceipt({ editing: receipt })}
                  onDeleteReceipt={deleteReceipt}
                  onNotify={(msg) => showToast(msg, false)}
                />
              </Suspense>
            )}

            {activeTab === 'weekly' && (
              <Suspense fallback={<TabFallback />}>
                <WeeklyReport
                  data={data}
                  todayKey={todayKey}
                  currentWeekStartKey={currentWeekStartKey}
                  weekSummary={reportWeekSummary}
                  onChangeWeek={setReportWeekStart}
                  onEditDay={handleEditDayFromReport}
                  onShareWeek={() => setShareWeekTarget(reportWeekSummary)}
                  onScanReceipt={() => handleOpenScanReceipt()}
                  onOpenReceiptsVault={() => setActiveTab('receipts')}
                  onNotify={(msg) => showToast(msg, false)}
                />
              </Suspense>
            )}

            {activeTab === 'monthly' && (
              <Suspense fallback={<TabFallback />}>
                <MonthlyReport
                  data={data}
                  todayKey={todayKey}
                  monthSummary={reportMonthSummary}
                  allTimeSummary={allTimeSummary}
                  onChangeMonth={(year, month) => setReportMonth({ year, month })}
                  onEditDay={handleEditDayFromReport}
                  onJumpToWeek={handleJumpToWeekFromMonth}
                  onScanReceipt={() => handleOpenScanReceipt()}
                  onOpenReceiptsVault={() => setActiveTab('receipts')}
                  onNotify={(msg) => showToast(msg, false)}
                />
              </Suspense>
            )}

            {activeTab === 'settings' && (
              <Suspense fallback={<TabFallback />}>
                <SettingsView
                  data={data}
                  theme={theme}
                  user={user}
                  syncStatus={syncStatus}
                  lastSyncedAt={lastSyncedAt}
                  onSetTheme={setTheme}
                  onUpdateSettings={handleUpdateSettings}
                  onImportData={importData}
                  onResetAllData={resetAllData}
                  onOpenAuth={(mode = 'login') => setAuthModalMode(mode)}
                  onOpenGuide={handleOpenGuide}
                  onOpenAnalytics={user?.isAdmin ? () => setActiveTab('analytics') : undefined}
                  onSyncNow={() => void syncNow()}
                  onLogout={() => void logout()}
                  onChangePassword={changePassword}
                  onSignOutAllDevices={signOutAllDevices}
                  onDeleteAccount={deleteMyAccount}
                />
              </Suspense>
            )}

            {activeTab === 'analytics' && user?.isAdmin && (
              <Suspense fallback={<TabFallback />}>
                <AnalyticsView />
              </Suspense>
            )}

            {activeTab === 'guide' && (
              <Suspense fallback={<TabFallback />}>
                <GuideView
                  currency={cur}
                  dailyMinimum={dailyMinimum}
                  workdaysPerWeek={workdaysPerWeek}
                  onBackToApp={() => {
                    setActiveTab('today');
                    if (typeof window !== 'undefined') {
                      window.history.replaceState(null, '', '#app');
                    }
                  }}
                />
              </Suspense>
            )}
          </main>

          <footer className="no-print mt-8 pb-2 text-center text-xs text-[#7B879E] dark:text-[#6E7A94]">
            Receiptzy ·{' '}
            <button
              type="button"
              onClick={handleOpenGuide}
              className="font-semibold text-[#54607A] underline-offset-2 hover:text-[#161B2E] hover:underline dark:text-[#98A4BC] dark:hover:text-[#F2F5FA]"
            >
              User Guide
            </button>{' '}
            · Property of Odelabs LLC
          </footer>
        </div>
      </div>

      {/* Log Income Modal (zero-scroll on mobile & desktop) */}
      <LogIncomeModal
        isOpen={logModalDate !== null}
        dateKey={logModalDate ?? selectedDate}
        daySummary={modalDaySummary}
        settings={data.settings}
        onClose={() => setLogModalDate(null)}
        onAddEntry={addEntry}
      />

      {/* Smart Receipt Capture & Review Modal */}
      {scanModalState.open && (
        <Suspense fallback={null}>
          <ScanReceiptModal
            isOpen={scanModalState.open}
            todayKey={todayKey}
            currency={cur}
            initialDate={scanModalState.dateKey}
            editingReceipt={scanModalState.editing}
            initialMode={scanModalState.mode}
            onClose={() => setScanModalState({ open: false })}
            onSaveNew={(receipt, imageDataUrl) => {
              addReceipt(receipt, imageDataUrl);
            }}
            onSaveEdit={(receiptId, updates, imageDataUrl) => {
              updateReceipt(receiptId, updates, imageDataUrl);
            }}
          />
        </Suspense>
      )}

      {/* Shareable Win Card Modal */}
      {shareWeekTarget && (
        <Suspense fallback={null}>
          <ShareWinModal
            isOpen={shareWeekTarget !== null}
            weekSummary={shareWeekTarget}
            workdayStreak={workdayStreak}
            settings={data.settings}
            onClose={() => setShareWeekTarget(null)}
            onNotify={handleNotify}
          />
        </Suspense>
      )}

      {/* Auth Modal */}
      {authModalElement}

      {/* Undo / Status Toast */}
      <Toast toast={toast} onUndo={undoLastAction} onDismiss={dismissToast} />

      {/* Mobile Floating Navy Pill Dock */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-30 mx-auto max-w-md rounded-full bg-[#22293F]/95 px-2 py-1.5 shadow-xl backdrop-blur-md md:hidden dark:border dark:border-[#2C354D] dark:bg-[#1B2234]/95"
      >
        <div className="grid grid-cols-5 gap-1">
          {PRIMARY_NAV.map(({ key, mobileLabel, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex min-h-[46px] flex-col items-center justify-center whitespace-nowrap rounded-full px-1 py-1 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-[#8CE3CB] text-[#182032]'
                    : 'text-[#9CA7C0] hover:text-white'
                }`}
              >
                <Icon className="mb-0.5 h-4 w-4 shrink-0" />
                {mobileLabel}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
