import type {
  AllTimeSummary,
  AppData,
  AppSettings,
  DaySummary,
  MonthSummary,
  MonthWeekSlice,
  SourceBreakdownItem,
  Weekday,
  WeekSummary,
} from '../types';
import {
  addDays,
  formatMonthLabel,
  formatShortDate,
  getMonthDates,
  getMonthKey,
  getWeekDates,
  getWeekStartKey,
  getWeekday,
} from './dates';

export const DEFAULT_SETTINGS: AppSettings = {
  dailyMinimum: 300,
  workdaysPerWeek: 6,
  defaultRestDay: 0, // Sunday
  defaultRestDays: [0], // Sunday
  weekStartsOn: 1, // Monday
  currencySymbol: '$',
  userName: '',
  onboardingCompleted: false,
};

export function normalizeRestDays(
  restDays?: Weekday[],
  legacyRestDay: Weekday = 0,
  legacyWorkdaysPerWeek = 6
): Weekday[] {
  if (Array.isArray(restDays)) {
    const valid = Array.from(
      new Set(
        restDays.filter(
          (d): d is Weekday => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6
        )
      )
    ).sort((a, b) => a - b);
    // Keep at least 1 workday per week
    return valid.slice(0, 6);
  }
  if (legacyWorkdaysPerWeek >= 7) return [];
  return [legacyRestDay];
}

export function getDefaultRestDays(settings: AppSettings): Weekday[] {
  return normalizeRestDays(
    settings.defaultRestDays,
    settings.defaultRestDay,
    settings.workdaysPerWeek
  );
}

export function createInitialAppData(settings: Partial<AppSettings> = {}): AppData {
  const mergedRestDays = normalizeRestDays(
    settings.defaultRestDays,
    settings.defaultRestDay ?? DEFAULT_SETTINGS.defaultRestDay,
    settings.workdaysPerWeek ?? DEFAULT_SETTINGS.workdaysPerWeek
  );
  return {
    version: 1,
    settings: {
      ...DEFAULT_SETTINGS,
      ...settings,
      defaultRestDays: mergedRestDays,
      defaultRestDay: mergedRestDays[0] ?? DEFAULT_SETTINGS.defaultRestDay,
      workdaysPerWeek: 7 - mergedRestDays.length,
    },
    days: {},
    receipts: [],
    weekRestDayOverrides: {},
    targetHistory: [],
    dayTargetOverrides: {},
    excusedDates: [],
  };
}

/**
 * Resolves the active dailyMinimum for a specific date using effective-dated targetHistory
 * so changing your daily minimum in the future never rewrites past weeks/months.
 * Automatically falls back to settings.dailyMinimum if no real entries exist or history is out of sync.
 */
export function getDailyMinimumForDate(dateKey: string, data: AppData): number {
  const dayOverride = data.dayTargetOverrides?.[dateKey];
  if (typeof dayOverride === 'number' && Number.isFinite(dayOverride) && dayOverride > 0) {
    return roundMoney(dayOverride);
  }

  const currentMin = roundMoney(data.settings.dailyMinimum);
  const history = data.targetHistory;
  if (!history || history.length === 0) {
    return currentMin;
  }

  // Only preserve historical dailyMinimum overrides for dates that actually have
  // logged entries on or before the change boundary; unlogged past days use currentMin.
  const earliestLoggedDate = Object.keys(data.days)
    .filter((k) => (data.days[k]?.entries?.length ?? 0) > 0)
    .sort()[0];
  if (!earliestLoggedDate) {
    return currentMin;
  }

  // If the latest history entry doesn't match settings.dailyMinimum, history is stale — use currentMin
  if (roundMoney(history[history.length - 1].dailyMinimum) !== currentMin) {
    return currentMin;
  }

  // Days strictly before the user's earliest logged date should use currentMin (not an old rate)
  if (dateKey < earliestLoggedDate) {
    return currentMin;
  }

  let resolved = history[0].dailyMinimum;
  for (const item of history) {
    if (item.effectiveFrom <= dateKey) {
      resolved = item.dailyMinimum;
    } else {
      break;
    }
  }
  return roundMoney(resolved);
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function computeRemainingPace(
  days: DaySummary[],
  workdays: DaySummary[],
  periodTarget: number,
  totalEarned: number,
  remainingForGoal: number
): { remainingWorkdays: number; requiredDailyPace: number } {
  const todayDay = days.find((d) => d.isToday);
  const futureWorkdays = workdays.filter((d) => d.isFuture);
  const todayInProgress = todayDay?.status === 'in_progress';
  const remainingWorkdays = futureWorkdays.length + (todayInProgress ? 1 : 0);

  if (remainingForGoal <= 0 || remainingWorkdays <= 0) {
    return { remainingWorkdays, requiredDailyPace: 0 };
  }

  if (todayInProgress && todayDay) {
    // Spread remaining goal evenly from start of today across [today, ...futureWorkdays]
    const earnedExcludingToday = roundMoney(totalEarned - todayDay.earned);
    const neededFromStartOfToday = Math.max(0, periodTarget - earnedExcludingToday);
    return {
      remainingWorkdays,
      requiredDailyPace: roundMoney(neededFromStartOfToday / remainingWorkdays),
    };
  }

  return {
    remainingWorkdays,
    requiredDailyPace: roundMoney(remainingForGoal / remainingWorkdays),
  };
}

/**
 * Resolves all designated rest-day dates in a 7-day week (0 to 6 dates).
 * Supports both modern array overrides and legacy single-string overrides.
 */
export function getRestDaysForWeek(weekStartKey: string, data: AppData): string[] {
  const dates = getWeekDates(weekStartKey);
  const override = data.weekRestDayOverrides[weekStartKey];

  if (Array.isArray(override)) {
    return Array.from(new Set(override.filter((d) => dates.includes(d))))
      .sort()
      .slice(0, 6);
  }

  if (typeof override === 'string' && override !== '' && dates.includes(override)) {
    return [override];
  }

  const defaultRestDays = getDefaultRestDays(data.settings);
  if (defaultRestDays.length === 0) return [];
  return dates.filter((d) => defaultRestDays.includes(getWeekday(d)));
}

/**
 * Legacy helper returning the first designated rest day in a week (or '' if none).
 */
export function getRestDayForWeek(weekStartKey: string, data: AppData): string {
  return getRestDaysForWeek(weekStartKey, data)[0] ?? '';
}

export function computeDaySummary(
  dateKey: string,
  data: AppData,
  todayKey: string
): DaySummary {
  const weekStartKey = getWeekStartKey(dateKey, data.settings.weekStartsOn);
  const restDayDates = getRestDaysForWeek(weekStartKey, data);
  const isRestDay = restDayDates.includes(dateKey);
  const isExcusedDay = !isRestDay && (data.excusedDates?.includes(dateKey) ?? false);
  const weekday = getWeekday(dateKey);

  const isToday = dateKey === todayKey;
  const isPast = dateKey < todayKey;
  const isFuture = dateKey > todayKey;

  const entries = data.days[dateKey]?.entries ?? [];
  const earned = roundMoney(entries.reduce((sum, e) => sum + e.amount, 0));
  const target = isRestDay || isExcusedDay ? 0 : getDailyMinimumForDate(dateKey, data);

  if (isRestDay) {
    return {
      date: dateKey,
      weekday,
      weekStartKey,
      isRestDay: true,
      isExcusedDay: false,
      isToday,
      isPast,
      isFuture,
      target: 0,
      earned,
      entries,
      shortfall: 0,
      todayRemaining: 0,
      surplus: earned,
      netDelta: earned,
      status: earned > 0 ? 'rest_bonus' : 'rest',
    };
  }

  if (isExcusedDay) {
    return {
      date: dateKey,
      weekday,
      weekStartKey,
      isRestDay: false,
      isExcusedDay: true,
      isToday,
      isPast,
      isFuture,
      target: 0,
      earned,
      entries,
      shortfall: 0,
      todayRemaining: 0,
      surplus: earned,
      netDelta: earned,
      status: 'excused',
    };
  }

  if (earned >= target && target > 0) {
    const surplus = roundMoney(earned - target);
    return {
      date: dateKey,
      weekday,
      weekStartKey,
      isRestDay: false,
      isExcusedDay: false,
      isToday,
      isPast,
      isFuture,
      target,
      earned,
      entries,
      shortfall: 0,
      todayRemaining: 0,
      surplus,
      netDelta: surplus,
      status: 'hit',
    };
  }

  if (isPast) {
    const shortfall = roundMoney(Math.max(0, target - earned));
    return {
      date: dateKey,
      weekday,
      weekStartKey,
      isRestDay: false,
      isExcusedDay: false,
      isToday: false,
      isPast: true,
      isFuture: false,
      target,
      earned,
      entries,
      shortfall,
      todayRemaining: 0,
      surplus: 0,
      netDelta: roundMoney(-shortfall),
      status: 'shortfall',
    };
  }

  if (isToday) {
    const todayRemaining = roundMoney(Math.max(0, target - earned));
    return {
      date: dateKey,
      weekday,
      weekStartKey,
      isRestDay: false,
      isExcusedDay: false,
      isToday: true,
      isPast: false,
      isFuture: false,
      target,
      earned,
      entries,
      shortfall: 0,
      todayRemaining,
      surplus: 0,
      netDelta: roundMoney(earned - target),
      status: 'in_progress',
    };
  }

  // Future workday
  return {
    date: dateKey,
    weekday,
    weekStartKey,
    isRestDay: false,
    isExcusedDay: false,
    isToday: false,
    isPast: false,
    isFuture: true,
    target,
    earned,
    entries,
    shortfall: 0,
    todayRemaining: 0,
    surplus: 0,
    netDelta: earned > 0 ? roundMoney(earned - target) : 0,
    status: 'upcoming',
  };
}

export function computeWeekSummary(
  weekStartKey: string,
  data: AppData,
  todayKey: string
): WeekSummary {
  const weekDates = getWeekDates(weekStartKey);
  const weekEndKey = addDays(weekStartKey, 6);
  const restDayDates = getRestDaysForWeek(weekStartKey, data);
  const restDayDate = restDayDates[0] ?? '';
  const days = weekDates.map((d) => computeDaySummary(d, data, todayKey));

  const workdays = days.filter((d) => !d.isRestDay && !d.isExcusedDay);
  const weeklyTarget = roundMoney(workdays.reduce((s, d) => s + d.target, 0));
  const totalEarned = roundMoney(days.reduce((s, d) => s + d.earned, 0));

  const elapsedWorkdaysPast = workdays.filter((d) => d.isPast);
  const elapsedTarget = roundMoney(elapsedWorkdaysPast.reduce((s, d) => s + d.target, 0));
  const targetIncludingToday = roundMoney(
    workdays.filter((d) => d.isPast || d.isToday).reduce((s, d) => s + d.target, 0)
  );

  const grossShortfall = roundMoney(days.reduce((s, d) => s + d.shortfall, 0));
  const todayRemaining = roundMoney(days.reduce((s, d) => s + d.todayRemaining, 0));
  const grossShortfallWithToday = roundMoney(grossShortfall + todayRemaining);
  const totalSurplus = roundMoney(days.reduce((s, d) => s + d.surplus, 0));

  // Net balance across closed days + surplus (surpluses offset missed balances)
  const netBalanceToDate = roundMoney(totalSurplus - grossShortfall);
  const netVsFullWeek = roundMoney(totalEarned - weeklyTarget);
  const remainingForWeeklyGoal = roundMoney(Math.max(0, weeklyTarget - totalEarned));

  const { remainingWorkdays, requiredDailyPace } = computeRemainingPace(
    days,
    workdays,
    weeklyTarget,
    totalEarned,
    remainingForWeeklyGoal
  );

  const daysHit = workdays.filter((d) => d.status === 'hit').length;
  const daysShortfall = workdays.filter((d) => d.status === 'shortfall').length;
  const missedDays = workdays.filter((d) => d.status === 'shortfall');

  return {
    weekStartKey,
    weekEndKey,
    restDayDate,
    restDayDates,
    days,
    weeklyTarget,
    elapsedTarget,
    targetIncludingToday,
    totalEarned,
    grossShortfall,
    grossShortfallWithToday,
    todayRemaining,
    totalSurplus,
    netBalanceToDate,
    netVsFullWeek,
    remainingForWeeklyGoal,
    remainingWorkdays,
    requiredDailyPace,
    workdaysTotal: workdays.length,
    workdaysElapsed: workdays.filter((d) => d.isPast || d.status === 'hit').length,
    daysHit,
    daysShortfall,
    missedDays,
  };
}

export function computeMonthSummary(
  year: number,
  month: number,
  data: AppData,
  todayKey: string
): MonthSummary {
  const monthDates = getMonthDates(year, month);
  const days = monthDates.map((d) => computeDaySummary(d, data, todayKey));

  const workdays = days.filter((d) => !d.isRestDay && !d.isExcusedDay);
  const restDaysTotal = days.length - workdays.length;
  const monthlyTarget = roundMoney(workdays.reduce((s, d) => s + d.target, 0));
  const totalEarned = roundMoney(days.reduce((s, d) => s + d.earned, 0));

  const elapsedClosedWorkdays = workdays.filter((d) => d.isPast || d.status === 'hit');
  const elapsedTarget = roundMoney(elapsedClosedWorkdays.reduce((s, d) => s + d.target, 0));

  const grossShortfall = roundMoney(days.reduce((s, d) => s + d.shortfall, 0));
  const todayRemaining = roundMoney(days.reduce((s, d) => s + d.todayRemaining, 0));
  const grossShortfallWithToday = roundMoney(grossShortfall + todayRemaining);
  const totalSurplus = roundMoney(days.reduce((s, d) => s + d.surplus, 0));
  const netBalanceToDate = roundMoney(totalSurplus - grossShortfall);
  const netVsFullMonth = roundMoney(totalEarned - monthlyTarget);
  const remainingForMonthlyGoal = roundMoney(Math.max(0, monthlyTarget - totalEarned));

  const { remainingWorkdays, requiredDailyPace } = computeRemainingPace(
    days,
    workdays,
    monthlyTarget,
    totalEarned,
    remainingForMonthlyGoal
  );

  const daysHit = workdays.filter((d) => d.status === 'hit').length;
  const daysShortfall = workdays.filter((d) => d.status === 'shortfall').length;
  const evaluatedDays = daysHit + daysShortfall;
  const hitRate = evaluatedDays > 0 ? Math.round((daysHit / evaluatedDays) * 100) : 0;
  const missedDays = workdays.filter((d) => d.status === 'shortfall');

  // Group month days by their weekStartKey for week-by-week breakdown inside this month
  const sliceMap = new Map<string, DaySummary[]>();
  for (const day of days) {
    const existing = sliceMap.get(day.weekStartKey);
    if (existing) {
      existing.push(day);
    } else {
      sliceMap.set(day.weekStartKey, [day]);
    }
  }

  const weekSlices: MonthWeekSlice[] = Array.from(sliceMap.entries()).map(
    ([weekStartKey, sliceDays]) => {
      const sliceWorkdays = sliceDays.filter((d) => !d.isRestDay && !d.isExcusedDay);
      const sliceEarned = roundMoney(sliceDays.reduce((s, d) => s + d.earned, 0));
      const sliceTarget = roundMoney(sliceWorkdays.reduce((s, d) => s + d.target, 0));
      const sliceShortfall = roundMoney(sliceDays.reduce((s, d) => s + d.shortfall, 0));
      const sliceSurplus = roundMoney(sliceDays.reduce((s, d) => s + d.surplus, 0));
      const firstDate = sliceDays[0].date;
      const lastDate = sliceDays[sliceDays.length - 1].date;
      return {
        weekStartKey,
        weekEndKey: addDays(weekStartKey, 6),
        label:
          firstDate === lastDate
            ? formatShortDate(firstDate)
            : `${formatShortDate(firstDate)} – ${formatShortDate(lastDate)}`,
        daysInMonth: sliceDays.length,
        workdaysInMonth: sliceWorkdays.length,
        target: sliceTarget,
        earned: sliceEarned,
        grossShortfall: sliceShortfall,
        totalSurplus: sliceSurplus,
        netBalanceToDate: roundMoney(sliceSurplus - sliceShortfall),
        daysHit: sliceWorkdays.filter((d) => d.status === 'hit').length,
        daysShortfall: sliceWorkdays.filter((d) => d.status === 'shortfall').length,
      };
    }
  );

  return {
    year,
    month,
    monthKey: getMonthKey(year, month),
    label: formatMonthLabel(year, month),
    days,
    workdaysTotal: workdays.length,
    restDaysTotal,
    workdaysElapsed: elapsedClosedWorkdays.length,
    monthlyTarget,
    elapsedTarget,
    totalEarned,
    grossShortfall,
    grossShortfallWithToday,
    todayRemaining,
    totalSurplus,
    netBalanceToDate,
    netVsFullMonth,
    remainingForMonthlyGoal,
    remainingWorkdays,
    requiredDailyPace,
    daysHit,
    daysShortfall,
    hitRate,
    missedDays,
    weekSlices,
  };
}

/**
 * Counts consecutive workdays meeting the daily minimum up through today.
 * Scheduled rest days are skipped so taking a rest day never breaks a streak.
 * If today is still in progress, the streak carries from yesterday until today closes.
 */
export function computeWorkdayStreak(data: AppData, todayKey: string, maxLookbackDays = 365): number {
  let streak = 0;

  for (let offset = 0; offset < maxLookbackDays; offset++) {
    const dateKey = addDays(todayKey, -offset);
    const summary = computeDaySummary(dateKey, data, todayKey);

    if (summary.isRestDay || summary.isExcusedDay) {
      continue;
    }

    if (offset === 0) {
      if (summary.status === 'hit') {
        streak++;
      }
      // If today is still in progress, continue checking yesterday without breaking
      continue;
    }

    if (summary.status === 'hit') {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Returns yesterday's DaySummary if yesterday was an unlogged workday ($0)
 * and the user hasn't already dismissed the check-in nudge for yesterday.
 */
export function getYesterdayCheckIn(data: AppData, todayKey: string): DaySummary | null {
  const hasAnyData = Object.values(data.days).some((d) => d.entries.length > 0);
  if (!hasAnyData) return null;

  const yesterdayKey = addDays(todayKey, -1);
  if (data.dismissedCheckInDate === yesterdayKey) return null;

  const yesterday = computeDaySummary(yesterdayKey, data, todayKey);
  if (!yesterday.isRestDay && !yesterday.isExcusedDay && yesterday.earned === 0) {
    return yesterday;
  }
  return null;
}

const KNOWN_SOURCES = [
  'Day Job',
  'Uber / Lyft',
  'Delivery',
  'Client',
  'Tips',
  'Side Gig',
  'Gig / App',
  'Cash',
  'Card',
  'Sales',
] as const;

export function extractSourceLabel(note: string): string {
  const trimmed = note.trim();
  if (!trimmed) return 'General';

  const dashIdx = trimmed.indexOf(' — ');
  if (dashIdx > 0) {
    return trimmed.slice(0, dashIdx).trim();
  }

  const lower = trimmed.toLowerCase();
  for (const tag of KNOWN_SOURCES) {
    if (lower === tag.toLowerCase() || lower.startsWith(`${tag.toLowerCase()} `)) {
      return tag;
    }
  }

  return 'General';
}

export function computeSourceBreakdown(days: DaySummary[]): SourceBreakdownItem[] {
  const totals = new Map<string, { total: number; count: number }>();
  let grandTotal = 0;

  for (const day of days) {
    for (const entry of day.entries) {
      const source = extractSourceLabel(entry.note);
      const current = totals.get(source) ?? { total: 0, count: 0 };
      current.total = roundMoney(current.total + entry.amount);
      current.count += 1;
      totals.set(source, current);
      grandTotal = roundMoney(grandTotal + entry.amount);
    }
  }

  if (grandTotal <= 0) return [];

  return Array.from(totals.entries())
    .map(([source, stat]) => ({
      source,
      total: stat.total,
      count: stat.count,
      percent: Math.round((stat.total / grandTotal) * 100),
    }))
    .sort((a, b) => b.total - a.total);
}

/**
 * Computes cumulative all-time balance from the user's earliest logged date through todayKey
 * so cross-week deficits and surplus paybacks are visible in one place.
 */
export function computeAllTimeSummary(data: AppData, todayKey: string): AllTimeSummary {
  const loggedDates = Object.keys(data.days)
    .filter((k) => (data.days[k]?.entries?.length ?? 0) > 0 && k <= todayKey)
    .sort();

  if (loggedDates.length === 0) {
    return {
      firstLoggedDate: null,
      totalDaysTracked: 0,
      totalEarned: 0,
      grossShortfall: 0,
      totalSurplus: 0,
      cumulativeNetBalance: 0,
      daysHit: 0,
      daysShortfall: 0,
    };
  }

  const firstLoggedDate = loggedDates[0];
  let totalDaysTracked = 0;
  let totalEarned = 0;
  let grossShortfall = 0;
  let totalSurplus = 0;
  let daysHit = 0;
  let daysShortfall = 0;

  let cursor = firstLoggedDate;
  for (let i = 0; i < 730 && cursor <= todayKey; i++) {
    const day = computeDaySummary(cursor, data, todayKey);
    totalDaysTracked++;
    totalEarned = roundMoney(totalEarned + day.earned);
    grossShortfall = roundMoney(grossShortfall + day.shortfall);
    totalSurplus = roundMoney(totalSurplus + day.surplus);
    if (day.status === 'hit') daysHit++;
    if (day.status === 'shortfall') daysShortfall++;
    cursor = addDays(cursor, 1);
  }

  return {
    firstLoggedDate,
    totalDaysTracked,
    totalEarned,
    grossShortfall,
    totalSurplus,
    cumulativeNetBalance: roundMoney(totalSurplus - grossShortfall),
    daysHit,
    daysShortfall,
  };
}
