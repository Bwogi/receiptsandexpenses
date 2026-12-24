import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CalendarRange,
  Camera,
  Car,
  Copy,
  ExternalLink,
  LayoutGrid,
  MapPin,
  Moon,
  Package,
  PenTool,
  Receipt,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthUser } from '../../lib/api';
import { formatCurrency } from '../../lib/dates';
import { BrandLogo } from '../ui/BrandLogo';
import { ProgressRing } from '../ui/ProgressRing';

interface LandingPageProps {
  theme: ThemeMode;
  currency: string;
  initialDailyMinimum: number;
  hasExistingData: boolean;
  user: AuthUser | null;
  onToggleTheme: () => void;
  onLaunchApp: (dailyMinimum?: number) => void;
  onLaunchReceipts?: () => void;
  onOpenAuth: (mode?: 'login' | 'register', preferredDailyMinimum?: number) => void;
  onOpenGuide: () => void;
}

const DAILY_OPTIONS = [150, 200, 300, 400, 500];

const MINI_BARS = [
  { label: 'M', height: 86, tone: 'hit' as const },
  { label: 'T', height: 56, tone: 'short' as const },
  { label: 'W', height: 78, tone: 'hit' as const },
  { label: 'T', height: 94, tone: 'hit' as const },
  { label: 'F', height: 76, tone: 'hit' as const },
  { label: 'S', height: 64, tone: 'today' as const },
  { label: 'S', height: 0, tone: 'off' as const },
];

type SampleReceiptKey = 'usps' | 'retail' | 'fuel';

const SAMPLE_RECEIPTS: Record<
  SampleReceiptKey,
  {
    tabLabel: string;
    merchant: string;
    dateLabel: string;
    total: number;
    category: string;
    badge: string;
    summary: string;
    highlights: Array<{
      label: string;
      value: string;
      pill?: string;
      action?: string;
      tone: 'aqua' | 'sand' | 'sage' | 'violet' | 'slate';
    }>;
  }
> = {
  usps: {
    tabLabel: 'USPS Shipping',
    merchant: 'United States Postal Service (USPS)',
    dateLabel: 'Dec 23 · 03:33 PM',
    total: 12.4,
    category: 'Shipping & Mail',
    badge: 'Tax-Deductible',
    summary:
      'Priority Mail package to Sacramento, CA 95833 · Est. delivery Mon Dec 28 · Up to $100 insurance included',
    highlights: [
      {
        label: 'Tracking Number',
        value: '9505 5146 9719 6357 2480 20',
        action: 'Track on USPS',
        tone: 'aqua',
      },
      {
        label: 'Expected Delivery',
        value: 'Mon, Dec 28, 2026',
        pill: 'In 5 days',
        tone: 'sand',
      },
      {
        label: 'Insurance Coverage',
        value: 'Up to $100.00 included ($0.00)',
        action: 'File claim',
        tone: 'sage',
      },
      {
        label: 'Marked on Receipt',
        value: 'Checkmarks on Delivery Date & Tracking # · QR arrow',
        tone: 'violet',
      },
    ],
  },
  retail: {
    tabLabel: 'Store / Electronics',
    merchant: 'Best Buy — University Town Center',
    dateLabel: 'Dec 23 · 01:15 PM',
    total: 249.0,
    category: 'Supplies & Gear',
    badge: 'Business',
    summary:
      'USB-C Monitor & Adapter · Return window ends Jan 22, 2027 · 1-year warranty included',
    highlights: [
      {
        label: 'Return Deadline',
        value: 'Fri, Jan 22, 2027 (30-day window)',
        pill: '30 days left',
        tone: 'sand',
      },
      {
        label: 'Warranty Coverage',
        value: '1-Year Manufacturer Warranty',
        tone: 'sage',
      },
      {
        label: 'Serial / Order #',
        value: 'BBY01-80694412 · SN C02X94',
        action: 'Copy',
        tone: 'aqua',
      },
      {
        label: 'Payment',
        value: 'Visa •••• 4242 · Tax $19.30',
        tone: 'slate',
      },
    ],
  },
  fuel: {
    tabLabel: 'Gas & Auto',
    merchant: 'Shell Service Station',
    dateLabel: 'Dec 23 · 08:12 AM',
    total: 49.12,
    category: 'Fuel & Auto',
    badge: 'Tax-Deductible',
    summary: 'Unleaded 11.45 gal @ $4.29/gal · Logged for rideshare & delivery mileage deduction',
    highlights: [
      {
        label: 'Fuel Volume & Rate',
        value: '11.45 gal @ $4.29/gal (Pump 6)',
        tone: 'aqua',
      },
      {
        label: 'Odometer / Vehicle',
        value: '64,210 mi · Work vehicle',
        tone: 'slate',
      },
      {
        label: 'Tax Status',
        value: 'Business / Schedule C deductible',
        tone: 'sage',
      },
      {
        label: 'Payment',
        value: 'Debit •••• 8814 · Auth 04192',
        tone: 'sand',
      },
    ],
  },
};

const HIGHLIGHT_TONE_CLASSES: Record<
  'aqua' | 'sand' | 'sage' | 'violet' | 'slate',
  string
> = {
  aqua: 'bg-[#E9F8F8] border-[#B4E4E5]/80 text-[#155E63] dark:bg-[#193338] dark:border-[#274B52] dark:text-[#8CE3CB]',
  sand: 'bg-[#FEF3D9] border-[#F1D89F]/80 text-[#8A5300] dark:bg-[#3A3122] dark:border-[#52452E] dark:text-[#F7CE76]',
  sage: 'bg-[#EBF5DB] border-[#CCE2AA]/80 text-[#2D5B1E] dark:bg-[#243222] dark:border-[#364B33] dark:text-[#B6E394]',
  violet: 'bg-[#F3E8FF] border-[#E9D5FF] text-[#6B21A8] dark:bg-[#2E1E42] dark:border-[#493066] dark:text-[#D8B4FE]',
  slate: 'bg-[#F5F7FA] border-slate-200/80 text-[#39455E] dark:bg-[#1F2537] dark:border-[#2A3248] dark:text-[#CBD5E1]',
};

export function LandingPage({
  theme,
  currency,
  initialDailyMinimum,
  hasExistingData,
  user,
  onToggleTheme,
  onLaunchApp,
  onLaunchReceipts,
  onOpenAuth,
  onOpenGuide,
}: LandingPageProps) {
  const [selectedDaily, setSelectedDaily] = useState<number>(initialDailyMinimum || 300);
  const [previewMode, setPreviewMode] = useState<'receipts' | 'income'>('receipts');
  const [sampleReceiptKey, setSampleReceiptKey] = useState<SampleReceiptKey>('usps');

  useEffect(() => {
    if (initialDailyMinimum > 0) {
      setSelectedDaily(initialDailyMinimum);
    }
  }, [initialDailyMinimum]);

  const weeklyGoal = selectedDaily * 6;
  const monthlyGoal = selectedDaily * 26;
  const sampleEarned = Math.round(weeklyGoal * 0.74);
  const sampleMissed = Math.round(selectedDaily * 0.25);
  const sampleSurplus = Math.round(selectedDaily * 0.35);
  const sampleNet = sampleSurplus - sampleMissed;

  const dayJobShare = Math.round((selectedDaily * 0.5) / 5) * 5;
  const deliveryShare = Math.round((selectedDaily * 0.33) / 5) * 5;
  const otherShare = selectedDaily - dayJobShare - deliveryShare;

  const activeReceipt = SAMPLE_RECEIPTS[sampleReceiptKey];

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#F3F5F8] text-[#161B2E] transition-colors duration-200 dark:bg-[#0D111C] dark:text-[#F2F5FA]">
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-[380px] max-w-4xl rounded-full bg-gradient-to-r from-[#8CE3CB]/30 via-[#93B4FF]/25 to-[#F9E6BE]/35 blur-3xl dark:from-[#8CE3CB]/12 dark:via-[#4F74C9]/15 dark:to-[#193338]/25"
      />

      {/* Floating Pill Header */}
      <header className="relative z-20 mx-auto w-full max-w-4xl px-3.5 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 sm:pt-6">
        <div className="flex items-center justify-between gap-2 rounded-full border border-white/80 bg-white/80 px-2.5 py-1.5 shadow-sm backdrop-blur-md sm:gap-3 sm:px-3 sm:py-2 dark:border-[#262E43] dark:bg-[#171C2B]/85">
          <div className="flex min-w-0 items-center gap-2 pl-0.5 sm:gap-2.5 sm:pl-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1D2437] dark:ring-1 dark:ring-white/10">
              <BrandLogo className="h-7 w-7" />
            </div>
            <span className="truncate text-sm font-extrabold tracking-tight">Receiptzy</span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!user && (
              <button
                type="button"
                onClick={() => onOpenAuth('login', selectedDaily)}
                className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-slate-200/90 bg-[#F5F7FA] px-2.5 text-xs font-semibold text-[#1E2438] transition hover:bg-slate-200/70 sm:h-9 sm:px-3.5 dark:border-[#303A54] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#2A334B]"
              >
                Sign in
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200/90 bg-[#F5F7FA] text-[#1E2438] transition hover:bg-slate-200/70 sm:h-9 sm:w-9 dark:border-[#303A54] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#2A334B]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => onLaunchApp()}
              className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#1E2438] px-3 text-xs font-semibold text-white transition hover:bg-[#2B334E] sm:h-9 sm:gap-1.5 sm:px-4 dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
            >
              <span className="sm:hidden">{hasExistingData || user ? 'Open' : 'Start'}</span>
              <span className="hidden sm:inline">
                {hasExistingData || user ? 'Open App' : 'Launch App'}
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Centered Editorial Hero + Interactive Showcase */}
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center px-5 py-6 sm:px-8 sm:py-8">
        {/* Centered Copy */}
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#B4E4E5]/80 bg-white/85 px-3.5 py-1 text-xs font-semibold text-[#155E63] shadow-xs backdrop-blur-sm dark:border-[#274B52] dark:bg-[#193338]/85 dark:text-[#8CE3CB]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-[#8CE3CB]" />
            <span>Daily income · Smart receipts &amp; expenses</span>
          </div>

          <h1 className="mt-4 text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
            Hit{' '}
            <span className="bg-gradient-to-r from-[#1B7A7E] to-[#3156A8] bg-clip-text text-transparent tabular-nums dark:from-[#8CE3CB] dark:to-[#93B4FF]">
              {formatCurrency(monthlyGoal, currency)}/mo
            </span>{' '}
            &amp; keep every receipt detail that matters.
          </h1>

          <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-[#54607A] sm:text-base dark:text-[#98A4BC]">
            Track your{' '}
            <strong className="font-semibold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
              {formatCurrency(selectedDaily, currency)}/day
            </strong>{' '}
            income goal across jobs &amp; gigs, and snap any receipt to capture what&apos;s unique
            to it — tracking numbers, delivery &amp; return countdowns, warranties, handwritten
            notes, and true net take-home.
          </p>

          {/* Dual Action Pills */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onLaunchApp(selectedDaily)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#1E2438] px-6 text-sm font-semibold text-white shadow-md transition hover:scale-[1.01] hover:bg-[#2B334E] active:scale-[0.99] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
            >
              <span>
                {hasExistingData
                  ? 'Open My Tracker'
                  : `Start ${formatCurrency(selectedDaily, currency)}/day plan`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => (onLaunchReceipts ? onLaunchReceipts() : onLaunchApp(selectedDaily))}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#1B7A7E]/35 bg-white/90 px-5 text-sm font-semibold text-[#155E63] shadow-xs transition hover:bg-[#E9F8F8] dark:border-[#274B52] dark:bg-[#193338]/85 dark:text-[#8CE3CB] dark:hover:bg-[#214249]"
            >
              <Camera className="h-4 w-4" />
              <span>Scan a receipt</span>
            </button>
          </div>
        </div>

        {/* Sleek Interactive App Showcase (Toggle between Smart Receipts & Daily Income!) */}
        <div className="mt-7 w-full sm:mt-8">
          <div className="surface-card rounded-[28px] border border-slate-200/80 bg-white/95 p-3.5 shadow-xl backdrop-blur-sm sm:p-5 dark:border-[#262E43] dark:bg-[#171C2B]/95">
            {/* Showcase Top Toolbar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5 dark:border-[#242B40]">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                <div className="ml-1.5 inline-flex rounded-full bg-[#F3F5F8] p-0.5 dark:bg-[#121725]">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('receipts')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      previewMode === 'receipts'
                        ? 'bg-[#1E2438] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                        : 'text-[#54607A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white'
                    }`}
                  >
                    <Receipt className="h-3 w-3" />
                    Smart Receipts
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('income')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      previewMode === 'income'
                        ? 'bg-[#1E2438] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                        : 'text-[#54607A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-3 w-3" />
                    Daily Income
                  </button>
                </div>
              </div>

              {previewMode === 'receipts' ? (
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { key: 'usps', label: 'USPS Shipping', icon: Package },
                      { key: 'retail', label: 'Electronics', icon: ShoppingBag },
                      { key: 'fuel', label: 'Gas & Auto', icon: Car },
                    ] as const
                  ).map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSampleReceiptKey(key)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                        sampleReceiptKey === key
                          ? 'bg-[#1B7A7E] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                          : 'bg-[#F3F5F8] text-[#4C5870] hover:bg-[#E7EBF2] dark:bg-[#1F2537] dark:text-[#A0ADC6] dark:hover:bg-[#29324A]'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {DAILY_OPTIONS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setSelectedDaily(amt)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums transition ${
                        selectedDaily === amt
                          ? 'bg-[#1E2438] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                          : 'bg-[#F3F5F8] text-[#4C5870] hover:bg-[#E7EBF2] dark:bg-[#1F2537] dark:text-[#A0ADC6] dark:hover:bg-[#29324A]'
                      }`}
                    >
                      {formatCurrency(amt, currency)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Mini App Shell */}
            <div className="flex gap-3.5 sm:gap-4">
              {/* Decorative Mini Navy Pill Sidebar (sm+) */}
              <div className="hidden w-12 shrink-0 flex-col items-center justify-between rounded-[24px] bg-[#22293F] py-3.5 sm:flex dark:bg-[#121725]">
                <div className="flex flex-col items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('income')}
                    aria-label="Preview Daily Income"
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                      previewMode === 'income'
                        ? 'bg-[#8CE3CB] text-[#182032]'
                        : 'text-[#8C98B5] hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('receipts')}
                    aria-label="Preview Smart Receipts"
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                      previewMode === 'receipts'
                        ? 'bg-[#8CE3CB] text-[#182032]'
                        : 'text-[#8C98B5] hover:text-white'
                    }`}
                  >
                    <Receipt className="h-4 w-4" />
                  </button>
                  <BarChart3 className="h-4 w-4 text-[#8C98B5]" />
                  <CalendarRange className="h-4 w-4 text-[#8C98B5]" />
                </div>
                <Settings className="h-4 w-4 text-[#8C98B5]" />
              </div>

              {/* Preview Body */}
              {previewMode === 'receipts' ? (
                <div className="min-w-0 flex-1 space-y-3">
                  {/* Captured Receipt Header Card */}
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F8F9FC] p-3.5 sm:p-4 dark:border-[#262E43] dark:bg-[#121725]">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F8F8] px-2.5 py-0.5 text-[10px] font-bold text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
                            <Sparkles className="h-2.5 w-2.5" />
                            {activeReceipt.tabLabel}
                          </span>
                          <span className="text-[11px] font-medium text-[#64708A] dark:text-[#8E9AB2]">
                            {activeReceipt.dateLabel}
                          </span>
                          <span className="rounded-full bg-[#DFEEC7] px-2 py-0.5 text-[10px] font-bold text-[#2D5B1E] dark:bg-[#243222] dark:text-[#B6E394]">
                            {activeReceipt.badge}
                          </span>
                        </div>
                        <h2 className="mt-1.5 text-base font-extrabold text-[#161B2E] sm:text-lg dark:text-[#F2F5FA]">
                          {activeReceipt.merchant}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#54607A] dark:text-[#98A4BC]">
                          {activeReceipt.summary}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="block text-xl font-extrabold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                          {formatCurrency(activeReceipt.total, currency)}
                        </span>
                        <span className="text-[10px] font-medium text-[#7B879E] dark:text-[#7E8BA3]">
                          {activeReceipt.category}
                        </span>
                      </div>
                    </div>

                    {/* Adaptive Per-Receipt Details Grid */}
                    <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {activeReceipt.highlights.map((hl) => (
                        <div
                          key={hl.label}
                          className={`flex flex-col justify-between gap-1.5 rounded-xl border px-3 py-2.5 ${HIGHLIGHT_TONE_CLASSES[hl.tone]}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                              {hl.label}
                            </span>
                            {hl.pill && (
                              <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[9px] font-bold text-white dark:bg-amber-400 dark:text-[#141926]">
                                {hl.pill}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-bold">{hl.value}</span>
                            {hl.action && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#161B2E] dark:bg-[#141926]/80 dark:text-[#F2F5FA]">
                                {hl.action === 'Copy' ? (
                                  <Copy className="h-2.5 w-2.5" />
                                ) : (
                                  <ExternalLink className="h-2.5 w-2.5" />
                                )}
                                {hl.action}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Mini Profit Impact Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EBF5DB]/70 px-3.5 py-2.5 text-[11px] dark:border dark:border-[#364B33] dark:bg-[#243222]/80">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#2D5B1E] dark:text-[#B6E394]">
                      <Scale className="h-3.5 w-3.5 shrink-0" />
                      Automatically paired with your Weekly &amp; Monthly income reports
                    </span>
                    <span className="font-bold text-[#11684E] tabular-nums dark:text-[#8CE3CB]">
                      Earned {formatCurrency(sampleEarned, currency)} − Spent{' '}
                      {formatCurrency(activeReceipt.total, currency)} = True Net Take-Home
                    </span>
                  </div>
                </div>
              ) : (
                <div className="min-w-0 flex-1 space-y-3">
                  {/* 4 Pastel Tiles */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                    <div className="rounded-2xl bg-[#F9E6BE] p-3 dark:border dark:border-[#52452E] dark:bg-[#3A3122]">
                      <p className="text-[10px] font-medium text-[#5C5340] dark:text-[#C5B99E]">
                        Unmade
                      </p>
                      <p className="mt-1 text-lg font-bold text-rose-700 tabular-nums dark:text-rose-300">
                        -{formatCurrency(sampleMissed, currency)}
                      </p>
                      <p className="text-[10px] text-[#5C5340] dark:text-[#C5B99E]">1 missed day</p>
                    </div>

                    <div className="rounded-2xl bg-[#D7E3FA] p-3 dark:border dark:border-[#303E5E] dark:bg-[#20293E]">
                      <p className="text-[10px] font-medium text-[#354B7A] dark:text-[#A3B9E6]">
                        Monthly (26d)
                      </p>
                      <p className="mt-1 text-lg font-bold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                        {formatCurrency(monthlyGoal, currency)}
                      </p>
                      <p className="text-[10px] text-[#354B7A] dark:text-[#A3B9E6]">Target pace</p>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 rounded-2xl bg-[#CCEFEF] p-3 dark:border dark:border-[#274B52] dark:bg-[#193338]">
                      <div className="min-w-0">
                        <p className="text-[10px] font-medium text-[#155E63] dark:text-[#9FD3D7]">
                          Weekly (6d)
                        </p>
                        <p className="mt-1 truncate text-lg font-bold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                          {formatCurrency(sampleEarned, currency)}
                        </p>
                        <p className="text-[10px] text-[#155E63] tabular-nums dark:text-[#8CE3CB]">
                          / {formatCurrency(weeklyGoal, currency)}
                        </p>
                      </div>
                      <div className="hidden shrink-0 md:block">
                        <ProgressRing percent={74} label="74%" size={42} strokeWidth={4} />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#DFEEC7] p-3 dark:border dark:border-[#364B33] dark:bg-[#243222]">
                      <p className="text-[10px] font-medium text-[#36522C] dark:text-[#A8CFA0]">
                        Net balance
                      </p>
                      <p className="mt-1 text-lg font-bold text-[#11684E] tabular-nums dark:text-[#8CE3CB]">
                        {formatCurrency(sampleNet, currency, true)}
                      </p>
                      <p className="text-[10px] font-semibold text-[#11684E] dark:text-[#8CE3CB]">
                        ● Covered
                      </p>
                    </div>
                  </div>

                  {/* Realistic Daily Income Stack Example */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5F7FA] px-3.5 py-2.5 text-[11px] dark:border dark:border-[#242B40] dark:bg-[#121725]">
                    <span className="font-semibold text-[#64708A] dark:text-[#8E9AB2]">
                      How a {formatCurrency(selectedDaily, currency)} day stacks up:
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold tabular-nums">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[#161B2E] shadow-2xs dark:bg-[#1F2537] dark:text-[#F2F5FA]">
                        Day job {formatCurrency(dayJobShare, currency)}
                      </span>
                      <span className="text-[#8B97AE]">+</span>
                      <span className="rounded-full bg-[#E6F7F4] px-2.5 py-0.5 text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
                        Uber / Delivery {formatCurrency(deliveryShare, currency)}
                      </span>
                      <span className="text-[#8B97AE]">+</span>
                      <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[#3156A8] dark:bg-[#20293E] dark:text-[#93B4FF]">
                        Tips / Side {formatCurrency(otherShare, currency)}
                      </span>
                      <span className="text-[#8B97AE]">=</span>
                      <span className="font-bold text-[#11684E] dark:text-[#8CE3CB]">
                        {formatCurrency(selectedDaily, currency)}
                      </span>
                    </div>
                  </div>

                  {/* Compact 7-Day Bar Visualization */}
                  <div className="rounded-2xl bg-[#F5F7FA] px-4 py-3 dark:border dark:border-[#242B40] dark:bg-[#121725]">
                    <div className="mb-2 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#161B2E] dark:text-[#F2F5FA]">
                        This week vs. {formatCurrency(selectedDaily, currency)}/day floor
                      </span>
                      <span className="font-medium text-[#64708A] dark:text-[#8E9AB2]">
                        5 / 6 days on track
                      </span>
                    </div>

                    <div className="relative flex h-16 items-end gap-2 pt-2">
                      <div
                        className="pointer-events-none absolute right-0 left-0 border-t border-dashed border-[#2C8E89]/70 dark:border-[#78DAC8]/70"
                        style={{ bottom: '70%' }}
                      />
                      {MINI_BARS.map((bar, idx) => (
                        <div
                          key={`${bar.label}-${idx}`}
                          className="flex h-full flex-1 flex-col items-center justify-end"
                        >
                          <div className="flex h-full w-full max-w-[34px] flex-col justify-end rounded-t-md bg-slate-200/50 dark:bg-[#1E2436]">
                            {bar.tone === 'short' && (
                              <div
                                className="w-full rounded-t-md border border-b-0 border-dashed border-rose-300 bg-rose-200/70 dark:border-rose-400/40 dark:bg-rose-500/20"
                                style={{ height: `${70 - bar.height}%` }}
                              />
                            )}
                            <div
                              className={`w-full ${
                                bar.tone === 'off'
                                  ? 'bg-transparent'
                                  : bar.tone === 'hit'
                                    ? 'rounded-t-md bg-[#3F949C] dark:bg-[#52BAC0]'
                                    : bar.tone === 'today'
                                      ? 'rounded-t-md bg-amber-400 dark:bg-amber-400/90'
                                      : 'bg-rose-500/85 dark:bg-rose-400/85'
                              }`}
                              style={{ height: `${bar.height}%` }}
                            />
                          </div>
                          <span className="mt-1 text-[10px] font-semibold text-[#64708A] dark:text-[#8E9AB2]">
                            {bar.tone === 'off' ? 'Off' : bar.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 3 Crisp Everyday-Value Cards */}
        <section className="mt-6 grid w-full grid-cols-1 gap-3 sm:mt-7 sm:grid-cols-3 sm:gap-4">
          <div className="surface-card rounded-[22px] border border-slate-200/80 bg-white/90 p-4 dark:border-[#262E43] dark:bg-[#171C2B]/90">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E9F8F8] text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
              <Sparkles className="h-4 w-4" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              Each receipt is different
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#64708A] dark:text-[#8E9AB2]">
              Shipping slips save tracking #s, delivery dates &amp; insurance; store receipts save
              return deadlines &amp; warranties — even handwritten checkmarks.
            </p>
          </div>

          <div className="surface-card rounded-[22px] border border-slate-200/80 bg-white/90 p-4 dark:border-[#262E43] dark:bg-[#171C2B]/90">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3D9] text-[#8A5300] dark:bg-[#3A3122] dark:text-[#F7CE76]">
              <Search className="h-4 w-4" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              Find any detail in a second
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#64708A] dark:text-[#8E9AB2]">
              Search by tracking number, city, item, policy, or note. Upcoming delivery and return
              deadlines surface automatically with countdown badges.
            </p>
          </div>

          <div className="surface-card rounded-[22px] border border-slate-200/80 bg-white/90 p-4 dark:border-[#262E43] dark:bg-[#171C2B]/90">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF5DB] text-[#2D5B1E] dark:bg-[#243222] dark:text-[#B6E394]">
              <Scale className="h-4 w-4" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              Know your true take-home
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#64708A] dark:text-[#8E9AB2]">
              Built right on top of your daily minimum &amp; unmade balance tracker — see income,
              expenses, tax-deductibles, and net take-home together.
            </p>
          </div>
        </section>

        {/* Quiet icon strip of real details captured */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] font-medium text-[#64708A] dark:text-[#8E9AB2]">
          <span className="inline-flex items-center gap-1">
            <Package className="h-3.5 w-3.5 text-[#155E63] dark:text-[#8CE3CB]" /> Tracking #s
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5 text-[#8A5300] dark:text-[#F7CE76]" /> Delivery &amp; return dates
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-[#2D5B1E] dark:text-[#B6E394]" /> Insurance &amp; warranties
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-[#3156A8] dark:text-[#93B4FF]" /> Destinations
          </span>
          <span className="inline-flex items-center gap-1">
            <PenTool className="h-3.5 w-3.5 text-[#6B21A8] dark:text-[#D8B4FE]" /> Handwritten marks
          </span>
        </div>
      </main>

      {/* Subtle 1-line Footer */}
      <footer className="relative z-10 mx-auto w-full max-w-4xl px-5 pb-5 text-center text-xs text-[#7B879E] sm:px-8 dark:text-[#6E7A94]">
        Free &amp; private · Works offline (PWA) ·{' '}
        <button
          type="button"
          onClick={onOpenGuide}
          className="font-semibold text-[#54607A] underline-offset-2 hover:text-[#161B2E] hover:underline dark:text-[#98A4BC] dark:hover:text-[#F2F5FA]"
        >
          User Guide
        </button>{' '}
        · Property of Odelabs LLC
      </footer>
    </div>
  );
}
