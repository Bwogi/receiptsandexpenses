export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun, 1 = Mon, ..., 6 = Sat

export interface IncomeEntry {
  id: string;
  amount: number;
  note: string;
  createdAt: string;
}

export interface DayRecord {
  date: string; // YYYY-MM-DD (local date)
  entries: IncomeEntry[];
}

export interface AppSettings {
  dailyMinimum: number; // default 300
  workdaysPerWeek: number; // derived: 7 - defaultRestDays.length (default 6)
  defaultRestDay: Weekday; // legacy primary rest day (default 0 = Sunday)
  defaultRestDays?: Weekday[]; // 0 to 6 weekdays off (default [0] = Sunday)
  weekStartsOn: 0 | 1; // 1 = Monday (default), 0 = Sunday
  currencySymbol: string; // default '$'
  userName?: string;
  onboardingCompleted?: boolean;
}

export interface TargetHistoryEntry {
  effectiveFrom: string; // YYYY-MM-DD (inclusive)
  dailyMinimum: number;
}

export type ReceiptType =
  | 'shipping'
  | 'retail'
  | 'dining'
  | 'groceries'
  | 'fuel_auto'
  | 'medical'
  | 'travel'
  | 'service'
  | 'utilities'
  | 'general';

export type ReceiptCategory =
  | 'Shipping & Mail'
  | 'Supplies & Gear'
  | 'Groceries'
  | 'Dining & Coffee'
  | 'Fuel & Auto'
  | 'Health & Medical'
  | 'Travel & Lodging'
  | 'Home & Services'
  | 'Bills & Utilities'
  | 'Shopping'
  | 'Other';

export type ReceiptHighlightKind =
  | 'tracking'
  | 'deadline'
  | 'date'
  | 'code'
  | 'coverage'
  | 'policy'
  | 'phone'
  | 'url'
  | 'location'
  | 'vehicle'
  | 'medical'
  | 'handwritten'
  | 'detail';

export interface ReceiptHighlight {
  id: string;
  label: string;
  value: string;
  kind: ReceiptHighlightKind;
  importance: 'high' | 'medium' | 'info';
  actionUrl?: string;
  actionLabel?: string;
  dateIso?: string; // YYYY-MM-DD for countdowns/reminders
  copyable?: boolean;
}

export interface ReceiptLineItem {
  id: string;
  name: string;
  quantity?: number;
  unitPrice?: number;
  total?: number;
  details?: string;
}

export interface ReceiptRecord {
  id: string;
  merchant: string;
  merchantLocation?: string;
  date: string; // YYYY-MM-DD
  time?: string;
  total: number;
  subtotal?: number;
  tax?: number;
  tip?: number;
  currency?: string;
  paymentMethod?: string;
  receiptType: ReceiptType;
  category: ReceiptCategory;
  summary: string;
  highlights: ReceiptHighlight[];
  items: ReceiptLineItem[];
  isBusiness: boolean;
  isTaxDeductible: boolean;
  hasImage?: boolean;
  notes?: string;
  rawText?: string;
  scanSource?: 'ai' | 'local_parser' | 'manual';
  createdAt: string;
  updatedAt?: string;
}

export interface ExpenseCategoryBreakdownItem {
  category: ReceiptCategory;
  total: number;
  count: number;
  percent: number;
}

export interface UpcomingReceiptAlert {
  receiptId: string;
  merchant: string;
  highlight: ReceiptHighlight;
  dateIso: string;
  daysUntil: number;
}

export interface ExpensePeriodSummary {
  totalSpent: number;
  receiptCount: number;
  businessTotal: number;
  personalTotal: number;
  taxDeductibleTotal: number;
  taxDeductibleCount: number;
  categoryBreakdown: ExpenseCategoryBreakdownItem[];
}

export interface AppData {
  version: number;
  settings: AppSettings;
  days: Record<string, DayRecord>;
  /**
   * Smart captured receipts & expenses (adaptive per-receipt details + line items).
   * Full receipt images are stored separately in IndexedDB by receipt.id to keep sync fast.
   */
  receipts?: ReceiptRecord[];
  /**
   * Maps a weekStartKey (YYYY-MM-DD) -> date string (legacy single day) or array of date strings (YYYY-MM-DD)
   * of the chosen rest days for that week. Allows flexible 0..6 days off per week.
   */
  weekRestDayOverrides: Record<string, string | string[]>;
  /**
   * Effective-dated dailyMinimum history so raising/lowering your goal never rewrites past reports.
   */
  targetHistory?: TargetHistoryEntry[];
  /**
   * Optional per-date daily minimum overrides (YYYY-MM-DD -> amount) so users can adjust
   * yesterday's or any specific day's target & unmade balance directly.
   */
  dayTargetOverrides?: Record<string, number>;
  /**
   * Extra excused days off (sick days, holidays, vacation) with $0 required target.
   */
  excusedDates?: string[];
  /**
   * Date key (YYYY-MM-DD) of a "Yesterday Check-In" nudge the user explicitly dismissed.
   */
  dismissedCheckInDate?: string;
}

export type DayStatus =
  | 'hit' // workday & earned >= target
  | 'shortfall' // past workday & earned < target
  | 'in_progress' // today workday & earned < target
  | 'upcoming' // future workday
  | 'rest' // rest day with $0 earned
  | 'rest_bonus' // rest day with >$0 earned
  | 'excused'; // sick/holiday day off

export interface DaySummary {
  date: string;
  weekday: Weekday;
  weekStartKey: string;
  isRestDay: boolean;
  isExcusedDay: boolean;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  target: number; // dailyMinimum on workday, 0 on rest day
  earned: number;
  entries: IncomeEntry[];
  /**
   * Unmade daily balance for elapsed (past) workdays.
   * For today (still in progress), shortfall is 0 and todayRemaining holds remaining target.
   * For future days or rest days, shortfall is 0.
   */
  shortfall: number;
  /**
   * Amount still needed today to reach dailyMinimum (only > 0 when isToday && workday && earned < target).
   */
  todayRemaining: number;
  /**
   * Extra earned above dailyMinimum on a workday, or any income earned on a rest day.
   */
  surplus: number;
  /**
   * earned - target (for elapsed days or days with earnings; 0 for untouched future workdays).
   */
  netDelta: number;
  status: DayStatus;
}

export interface WeekSummary {
  weekStartKey: string;
  weekEndKey: string;
  restDayDate: string;
  restDayDates: string[];
  days: DaySummary[];
  weeklyTarget: number;
  elapsedTarget: number; // includes past workdays; optionally excludes/includes today cleanly
  targetIncludingToday: number;
  totalEarned: number;
  /**
   * Sum of missed daily balances on elapsed past workdays (never offset by surplus).
   */
  grossShortfall: number;
  /**
   * Gross shortfall including today's still-unmade remainder if today is in this week.
   */
  grossShortfallWithToday: number;
  /**
   * Amount still needed today (if today falls in this week).
   */
  todayRemaining: number;
  /**
   * Sum of daily surpluses above dailyMinimum (plus any rest-day bonus earnings).
   */
  totalSurplus: number;
  /**
   * Net balance vs elapsed workdays (surpluses DO offset shortfalls).
   * Computed as totalEarned - elapsedWorkdaysTarget (or including today if today has hit/elapsed).
   */
  netBalanceToDate: number;
  /**
   * Net balance vs full weekly target (totalEarned - weeklyTarget).
   */
  netVsFullWeek: number;
  /**
   * Remaining dollars needed to reach the full weeklyTarget (e.g. $1,800).
   */
  remainingForWeeklyGoal: number;
  /**
   * Number of workdays remaining in the week (including today if today is a workday).
   */
  remainingWorkdays: number;
  /**
   * Dynamic required average per remaining workday to still reach the full weeklyTarget.
   */
  requiredDailyPace: number;
  workdaysTotal: number;
  workdaysElapsed: number; // past workdays + today if workday
  daysHit: number;
  daysShortfall: number;
  missedDays: DaySummary[];
}

export interface MonthWeekSlice {
  weekStartKey: string;
  weekEndKey: string;
  label: string;
  daysInMonth: number;
  workdaysInMonth: number;
  target: number;
  earned: number;
  grossShortfall: number;
  totalSurplus: number;
  netBalanceToDate: number;
  daysHit: number;
  daysShortfall: number;
}

export interface MonthSummary {
  year: number;
  month: number; // 0-11
  monthKey: string; // YYYY-MM
  label: string;
  days: DaySummary[];
  workdaysTotal: number;
  restDaysTotal: number;
  workdaysElapsed: number; // past workdays (and today if earned >= target or included in live)
  monthlyTarget: number;
  elapsedTarget: number;
  totalEarned: number;
  /**
   * Strict sum of missed daily balances across all elapsed past workdays in the month.
   */
  grossShortfall: number;
  grossShortfallWithToday: number;
  todayRemaining: number;
  totalSurplus: number;
  /**
   * Net balance to date (surpluses offset shortfalls).
   */
  netBalanceToDate: number;
  netVsFullMonth: number;
  remainingForMonthlyGoal: number;
  remainingWorkdays: number;
  requiredDailyPace: number;
  daysHit: number;
  daysShortfall: number;
  hitRate: number; // 0-100
  missedDays: DaySummary[];
  weekSlices: MonthWeekSlice[];
}

export interface SourceBreakdownItem {
  source: string;
  total: number;
  count: number;
  percent: number; // 0-100
}

export interface AllTimeSummary {
  firstLoggedDate: string | null;
  totalDaysTracked: number;
  totalEarned: number;
  grossShortfall: number;
  totalSurplus: number;
  cumulativeNetBalance: number;
  daysHit: number;
  daysShortfall: number;
}
