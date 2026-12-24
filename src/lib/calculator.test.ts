import { describe, expect, it } from 'vitest';
import {
  computeAllTimeSummary,
  computeDaySummary,
  computeMonthSummary,
  computeSourceBreakdown,
  computeWeekSummary,
  computeWorkdayStreak,
  createInitialAppData,
  getYesterdayCheckIn,
} from './calculator';
import type { AppData } from '../types';

function addIncome(data: AppData, date: string, amount: number, note = 'Test'): AppData {
  const existing = data.days[date]?.entries ?? [];
  return {
    ...data,
    days: {
      ...data.days,
      [date]: {
        date,
        entries: [
          ...existing,
          { id: `${date}-${existing.length}`, amount, note, createdAt: `${date}T12:00:00` },
        ],
      },
    },
  };
}

describe('Receiptzy calculator', () => {
  it('computes $300/day x 6 workdays = $1,800 weekly target with Sunday default rest day', () => {
    const data = createInitialAppData();
    // Week starting Monday 2026-12-07 through Sunday 2026-12-13
    const week = computeWeekSummary('2026-12-07', data, '2026-12-10');

    expect(week.weeklyTarget).toBe(1800);
    expect(week.workdaysTotal).toBe(6);
    expect(week.restDayDate).toBe('2026-12-13'); // Sunday
    expect(week.days.find((d) => d.date === '2026-12-13')?.isRestDay).toBe(true);
    expect(week.days.find((d) => d.date === '2026-12-13')?.target).toBe(0);
  });

  it('tracks BOTH strict missed daily balances (gross shortfall) AND net balance with surplus offset', () => {
    let data = createInitialAppData();
    // Today is Thursday 2026-12-10
    // Mon Dec 7: $200 -> $100 missed shortfall
    // Tue Dec 8: $450 -> $150 surplus
    // Wed Dec 9: $250 -> $50 missed shortfall
    // Thu Dec 10 (today): $100 so far -> $200 remaining today (in progress)
    data = addIncome(data, '2026-12-07', 200);
    data = addIncome(data, '2026-12-08', 450);
    data = addIncome(data, '2026-12-09', 250);
    data = addIncome(data, '2026-12-10', 100);

    const week = computeWeekSummary('2026-12-07', data, '2026-12-10');

    expect(week.totalEarned).toBe(1000);
    expect(week.grossShortfall).toBe(150); // $100 (Mon) + $50 (Wed) — NOT cancelled by Tue surplus
    expect(week.todayRemaining).toBe(200); // Thu still needs $200
    expect(week.totalSurplus).toBe(150); // Tue extra $150
    expect(week.netBalanceToDate).toBe(0); // +$150 surplus - $150 missed = $0 net!
    expect(week.daysHit).toBe(1);
    expect(week.daysShortfall).toBe(2);
    expect(week.missedDays.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-09']);

    // Remaining workdays: Thu (in progress), Fri, Sat = 3 workdays
    // Earned before today = $900, so from start of Thu needed = $900 across 3 days = $300/day
    expect(week.remainingWorkdays).toBe(3);
    expect(week.remainingForWeeklyGoal).toBe(800);
    expect(week.requiredDailyPace).toBe(300);
  });

  it('computes elevated recovery daily pace when behind weekly pace even with partial earnings today', () => {
    let data = createInitialAppData();
    // Mon Dec 7: $150 (-$150 shortfall), Tue Dec 8: $300, Wed Dec 9: $150 (-$150 shortfall)
    // Earned before today = $600; Thu Dec 10 (today) logged $100 so far.
    // Remaining workdays = Thu, Fri, Sat (3 days).
    // From start of Thu: $1,800 - $600 = $1,200 / 3 = $400/day required!
    data = addIncome(data, '2026-12-07', 150);
    data = addIncome(data, '2026-12-08', 300);
    data = addIncome(data, '2026-12-09', 150);
    data = addIncome(data, '2026-12-10', 100);

    const week = computeWeekSummary('2026-12-07', data, '2026-12-10');
    expect(week.grossShortfall).toBe(300);
    expect(week.netBalanceToDate).toBe(-300);
    expect(week.requiredDailyPace).toBe(400);
  });

  it('supports flexible per-week rest day overrides and counts rest-day earnings as bonus surplus', () => {
    let data = createInitialAppData();
    // Switch rest day for week of Dec 7 to Wednesday Dec 9 instead of Sunday Dec 13
    data.weekRestDayOverrides['2026-12-07'] = '2026-12-09';
    // Log $0 on Wed (rest day) and $80 bonus on a rest day in another check
    data = addIncome(data, '2026-12-09', 80, 'Optional side job');

    const wed = computeDaySummary('2026-12-09', data, '2026-12-10');
    const sun = computeDaySummary('2026-12-13', data, '2026-12-10');

    expect(wed.isRestDay).toBe(true);
    expect(wed.target).toBe(0);
    expect(wed.shortfall).toBe(0);
    expect(wed.surplus).toBe(80);
    expect(wed.status).toBe('rest_bonus');

    expect(sun.isRestDay).toBe(false);
    expect(sun.target).toBe(300);
  });

  it('computes accurate monthly report totals, missed days ledger, and week slices', () => {
    let data = createInitialAppData();
    // December 2026 has 31 days; Sundays are Dec 6, 13, 20, 27 (4 rest days) -> 27 workdays
    // Monthly target = 27 * $300 = $8,100
    // Suppose today is Dec 4, 2026 (Fri)
    // Dec 1 (Tue): $300 (hit)
    // Dec 2 (Wed): $220 ($80 shortfall)
    // Dec 3 (Thu): $350 ($50 surplus)
    data = addIncome(data, '2026-12-01', 300);
    data = addIncome(data, '2026-12-02', 220);
    data = addIncome(data, '2026-12-03', 350);

    const month = computeMonthSummary(2026, 11, data, '2026-12-04');
    expect(month.workdaysTotal).toBe(27);
    expect(month.restDaysTotal).toBe(4);
    expect(month.monthlyTarget).toBe(8100);
    expect(month.totalEarned).toBe(870);
    expect(month.grossShortfall).toBe(80);
    expect(month.totalSurplus).toBe(50);
    expect(month.netBalanceToDate).toBe(-30);
    expect(month.daysHit).toBe(2);
    expect(month.daysShortfall).toBe(1);
    expect(month.hitRate).toBe(67);
    expect(month.missedDays.map((d) => d.date)).toEqual(['2026-12-02']);
    expect(month.weekSlices.length).toBeGreaterThanOrEqual(5);
  });

  it('counts workday streaks while skipping scheduled rest days and preserving streak while today is in progress', () => {
    let data = createInitialAppData();
    // Fri Dec 4: $300, Sat Dec 5: $320, Sun Dec 6: Rest Day ($0), Mon Dec 7: $350
    // Today = Tue Dec 8 ($100 in progress) -> streak should be 3 (Fri, Sat, Mon)
    data = addIncome(data, '2026-12-04', 300);
    data = addIncome(data, '2026-12-05', 320);
    data = addIncome(data, '2026-12-07', 350);
    data = addIncome(data, '2026-12-08', 100);

    expect(computeWorkdayStreak(data, '2026-12-08')).toBe(3);

    // Once today hits $300+, streak jumps to 4
    data = addIncome(data, '2026-12-08', 200);
    expect(computeWorkdayStreak(data, '2026-12-08')).toBe(4);
  });

  it('triggers yesterday check-in nudge only for unlogged past workdays once user has started tracking', () => {
    let data = createInitialAppData();
    // Brand-new empty state -> no nudge yet
    expect(getYesterdayCheckIn(data, '2026-12-10')).toBeNull();

    // User logged Monday Dec 7, forgot Wednesday Dec 9 (yesterday) -> nudge appears!
    data = addIncome(data, '2026-12-07', 300);
    const nudge = getYesterdayCheckIn(data, '2026-12-10');
    expect(nudge?.date).toBe('2026-12-09');

    // Dismissing yesterday clears the nudge
    data.dismissedCheckInDate = '2026-12-09';
    expect(getYesterdayCheckIn(data, '2026-12-10')).toBeNull();
  });

  it('preserves historical daily targets via targetHistory when dailyMinimum changes later', () => {
    let data = createInitialAppData({ dailyMinimum: 350 });
    data.targetHistory = [
      { effectiveFrom: '2026-12-01', dailyMinimum: 300 },
      { effectiveFrom: '2026-12-10', dailyMinimum: 350 },
    ];
    // Dec 8 earned $300 under old $300 target -> should remain Hit with $0 shortfall
    data = addIncome(data, '2026-12-08', 300);
    // Dec 10 earned $300 under new $350 target -> $50 remaining today
    data = addIncome(data, '2026-12-10', 300);

    const pastDay = computeDaySummary('2026-12-08', data, '2026-12-10');
    const today = computeDaySummary('2026-12-10', data, '2026-12-10');

    expect(pastDay.target).toBe(300);
    expect(pastDay.status).toBe('hit');
    expect(pastDay.shortfall).toBe(0);

    expect(today.target).toBe(350);
    expect(today.status).toBe('in_progress');
    expect(today.todayRemaining).toBe(50);
  });

  it('handles excused sick/holiday days without creating shortfalls or breaking streaks', () => {
    let data = createInitialAppData();
    // Mon Dec 7: $300 (hit), Tue Dec 8: Excused Off ($0), Wed Dec 9: $320 (hit)
    data = addIncome(data, '2026-12-07', 300);
    data = addIncome(data, '2026-12-09', 320);
    data.excusedDates = ['2026-12-08'];

    const tue = computeDaySummary('2026-12-08', data, '2026-12-10');
    expect(tue.isExcusedDay).toBe(true);
    expect(tue.target).toBe(0);
    expect(tue.shortfall).toBe(0);
    expect(tue.status).toBe('excused');
    expect(computeWorkdayStreak(data, '2026-12-10')).toBe(2);
  });

  it('computes income source breakdown and all-time carryover balance accurately', () => {
    let data = createInitialAppData();
    // Week 1: Mon Dec 7 $200 (-$100 shortfall), Tue Dec 8 $420 (+$120 surplus)
    data = addIncome(data, '2026-12-07', 200, 'Client — Design sprint');
    data = addIncome(data, '2026-12-08', 300, 'Client — Retainer');
    data = addIncome(data, '2026-12-08', 120, 'Tips — Bonus');

    const week = computeWeekSummary('2026-12-07', data, '2026-12-09');
    const sources = computeSourceBreakdown(week.days);
    expect(sources).toEqual([
      { source: 'Client', total: 500, count: 2, percent: 81 },
      { source: 'Tips', total: 120, count: 1, percent: 19 },
    ]);

    const allTime = computeAllTimeSummary(data, '2026-12-09');
    expect(allTime.firstLoggedDate).toBe('2026-12-07');
    expect(allTime.totalEarned).toBe(620);
    expect(allTime.grossShortfall).toBe(100);
    expect(allTime.totalSurplus).toBe(120);
    expect(allTime.cumulativeNetBalance).toBe(20);
  });

  it('uses the full $1,800 weekly target when dailyMinimum is $300 even if stale targetHistory exists with no entries', () => {
    const data = createInitialAppData({ dailyMinimum: 300 });
    data.targetHistory = [{ effectiveFrom: '2026-12-01', dailyMinimum: 200 }];

    const week = computeWeekSummary('2026-12-07', data, '2026-12-10');
    expect(week.weeklyTarget).toBe(1800);
  });

  it('supports multiple default days off (e.g. Sat & Sun off = 5 workdays / $1,500 week) and skips them in streaks', () => {
    let data = createInitialAppData({ dailyMinimum: 300, defaultRestDays: [0, 6] });
    // Week of Mon Dec 7 – Sun Dec 13, 2026: Sat Dec 12 & Sun Dec 13 are rest days
    const week = computeWeekSummary('2026-12-07', data, '2026-12-10');
    expect(week.workdaysTotal).toBe(5);
    expect(week.weeklyTarget).toBe(1500);
    expect(week.restDayDates).toEqual(['2026-12-12', '2026-12-13']);
    expect(week.days.find((d) => d.date === '2026-12-12')?.isRestDay).toBe(true);
    expect(week.days.find((d) => d.date === '2026-12-13')?.isRestDay).toBe(true);

    // Fri Dec 11 hit ($300), Sat Dec 12 off, Sun Dec 13 off, Mon Dec 14 hit ($310) -> 2-day streak!
    data = addIncome(data, '2026-12-11', 300);
    data = addIncome(data, '2026-12-14', 310);
    expect(computeWorkdayStreak(data, '2026-12-14')).toBe(2);
  });

  it('supports multi-day per-week overrides (adding extra days off or working all 7 days)', () => {
    const data = createInitialAppData({ dailyMinimum: 300, defaultRestDays: [0] });
    // Take 3 days off this week (Wed Dec 9, Sat Dec 12, Sun Dec 13) -> 4 workdays = $1,200
    data.weekRestDayOverrides['2026-12-07'] = ['2026-12-09', '2026-12-12', '2026-12-13'];
    const lightWeek = computeWeekSummary('2026-12-07', data, '2026-12-10');
    expect(lightWeek.workdaysTotal).toBe(4);
    expect(lightWeek.weeklyTarget).toBe(1200);
    expect(lightWeek.restDayDates).toEqual(['2026-12-09', '2026-12-12', '2026-12-13']);

    // Work all 7 days in another week via empty override [] -> 7 workdays = $2,100
    data.weekRestDayOverrides['2026-12-14'] = [];
    const fullWeek = computeWeekSummary('2026-12-14', data, '2026-12-15');
    expect(fullWeek.workdaysTotal).toBe(7);
    expect(fullWeek.weeklyTarget).toBe(2100);
    expect(fullWeek.restDayDates).toEqual([]);
  });

  it('supports per-day target overrides to adjust yesterday’s daily minimum and unmade balance directly', () => {
    let data = createInitialAppData({ dailyMinimum: 300 });
    data.targetHistory = [
      { effectiveFrom: '2026-12-21', dailyMinimum: 150 },
      { effectiveFrom: '2026-12-22', dailyMinimum: 300 },
    ];
    data = addIncome(data, '2026-12-21', 50);
    // Override Monday Dec 21 directly to $300 -> shortfall becomes $250 (not $100)
    data.dayTargetOverrides = { '2026-12-21': 300 };

    const mon = computeDaySummary('2026-12-21', data, '2026-12-22');
    expect(mon.target).toBe(300);
    expect(mon.shortfall).toBe(250);

    const week = computeWeekSummary('2026-12-21', data, '2026-12-22');
    expect(week.weeklyTarget).toBe(1800);
    expect(week.grossShortfall).toBe(250);
  });
});
