import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Cloud,
  Coffee,
  Flame,
  HeartHandshake,
  Smartphone,
  Sun,
  Target,
  TrendingUp,
} from 'lucide-react';
import { formatCurrency } from '../../lib/dates';

interface GuideViewProps {
  currency?: string;
  dailyMinimum?: number;
  workdaysPerWeek?: number;
  standalone?: boolean;
  onBackToApp: () => void;
}

export function GuideView({
  currency = '$',
  dailyMinimum = 300,
  workdaysPerWeek = 6,
  standalone = false,
  onBackToApp,
}: GuideViewProps) {
  const cur = currency || '$';
  const weeklyGoal = dailyMinimum * workdaysPerWeek;
  const approxMonthlyWorkdays =
    workdaysPerWeek >= 7 ? 30 : Math.round((workdaysPerWeek / 7) * 30.4);
  const monthlyGoal = dailyMinimum * approxMonthlyWorkdays;

  const dayJobShare = Math.round((dailyMinimum * 0.5) / 5) * 5;
  const remainingAfterJob = dailyMinimum - dayJobShare;

  const exMonEarned = Math.round(dailyMinimum * 0.42);
  const exMonMissed = dailyMinimum - exMonEarned;
  const exTueEarned = Math.round(dailyMinimum * 0.1);
  const exWeekEarned = exMonEarned + exTueEarned;
  const exRemainingDays = Math.max(1, workdaysPerWeek - 1);
  const exRecoveryPace = Math.round((weeklyGoal - exMonEarned) / exRemainingDays);
  const exExtraBoost = Math.round(dailyMinimum * 0.25);
  const exGoodDayTotal = dailyMinimum + exExtraBoost;
  const exNewNet = exExtraBoost - exMonMissed;

  return (
    <div
      className={
        standalone ? 'mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8' : 'space-y-5 sm:space-y-6'
      }
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F7F4] px-3 py-1 text-xs font-semibold text-[#11684E] dark:bg-[#193338] dark:text-[#8CE3CB]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Simple Everyday Guide</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#161B2E] sm:text-3xl dark:text-[#F2F5FA]">
            How more2day Helps You Every Day
          </h1>
          <p className="mt-1 text-xs text-[#64708A] sm:text-sm dark:text-[#8E9AB2]">
            No complicated spreadsheets — just one daily number so you always know where you stand
            and when you’ve won the day.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToApp}
          className="inline-flex h-10 self-start items-center gap-1.5 rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#2B334E] sm:self-auto dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
        >
          {standalone ? (
            <>
              <span>Open more2day</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Today</span>
            </>
          )}
        </button>
      </div>

      <div className={standalone ? 'mt-6 space-y-5 sm:space-y-6' : 'space-y-5 sm:space-y-6'}>
        {/* 1. A Real Day With more2day */}
        <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-5 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#CCEFEF] text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
              <Sun className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#161B2E] sm:text-lg dark:text-[#F2F5FA]">
                A Typical Day Using more2day
              </h2>
              <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
                Example based on your {formatCurrency(dailyMinimum, cur)}/day goal (
                {formatCurrency(weeklyGoal, cur)}/week · ~{formatCurrency(monthlyGoal, cur)}/month)
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#E9F8F8] p-4 dark:border dark:border-[#274B52] dark:bg-[#193338]/70">
              <p className="text-xs font-extrabold text-[#155E63] dark:text-[#8CE3CB]">
                1. Morning — Know your number
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#2C3A4E] dark:text-[#D1DCEB]">
                Open more2day and see one clear goal:{' '}
                <strong>{formatCurrency(dailyMinimum, cur)} left to win today</strong>. Instead of
                stressing about making {formatCurrency(monthlyGoal, cur)} this month, you only have
                to focus on today.
              </p>
            </div>

            <div className="rounded-2xl bg-[#EEF3FD] p-4 dark:border dark:border-[#303E5E] dark:bg-[#20293E]/80">
              <p className="text-xs font-extrabold text-[#3156A8] dark:text-[#93B4FF]">
                2. After your shift — See what’s left
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#2C3A4E] dark:text-[#D1DCEB]">
                Finish your day job and tap <strong>+ Log Income</strong> to add{' '}
                <strong>{formatCurrency(dayJobShare, cur)}</strong>. Now you know you only need{' '}
                <strong>{formatCurrency(remainingAfterJob, cur)} more</strong> from Uber, Lyft,
                delivery, or tips — and the moment you hit it, you can head home guilt-free!
              </p>
            </div>

            <div className="rounded-2xl bg-[#FDF5E2] p-4 dark:border dark:border-[#52452E] dark:bg-[#3A3122]/80">
              <p className="text-xs font-extrabold text-[#8A5300] dark:text-[#F7CE76]">
                3. On a slow day — Get a simple catch-up plan
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#3F3728] dark:text-[#E5DAC2]">
                Had a slow Monday and only made <strong>{formatCurrency(exMonEarned, cur)}</strong>?
                No panic. more2day remembers the missing{' '}
                <strong>{formatCurrency(exMonMissed, cur)}</strong> and shows an easy way back:{' '}
                <em>
                  “Make {formatCurrency(exRecoveryPace, cur)}/day for the rest of the week — or make{' '}
                  {formatCurrency(exMonMissed, cur)} on a day off.”
                </em>
              </p>
            </div>

            <div className="rounded-2xl bg-[#F1F8E6] p-4 dark:border dark:border-[#364B33] dark:bg-[#243222]/80">
              <p className="text-xs font-extrabold text-[#11684E] dark:text-[#8CE3CB]">
                4. End of week &amp; month — See what actually worked
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#293D2D] dark:text-[#CFE3CE]">
                Check <strong>Weekly Report</strong> and <strong>Monthly Report</strong> to see how
                many days you won, which income sources paid the most, and whether extra good days
                covered any slow days.
              </p>
            </div>
          </div>
        </section>

        {/* 2. What the 3 Bottom Cards Mean (In Plain English) */}
        <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-5 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D7E3FA] text-[#3156A8] dark:bg-[#20293E] dark:text-[#93B4FF]">
              <Target className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#161B2E] sm:text-lg dark:text-[#F2F5FA]">
                What Each Card Means (In Plain English)
              </h2>
              <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
                Simple example: you made {formatCurrency(exMonEarned, cur)} Monday and{' '}
                {formatCurrency(exTueEarned, cur)} so far today
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#CCEFEF]/70 p-4 dark:border dark:border-[#274B52] dark:bg-[#193338]">
              <p className="text-xs font-bold text-[#155E63] dark:text-[#8CE3CB]">
                Week ({workdaysPerWeek}d) · {formatCurrency(exWeekEarned, cur)} /{' '}
                {formatCurrency(weeklyGoal, cur)}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#243B40] dark:text-[#C9E2E4]">
                <strong>Your total so far this week.</strong> Every dollar you log this week adds up
                here ({formatCurrency(exMonEarned, cur)} + {formatCurrency(exTueEarned, cur)} ={' '}
                {formatCurrency(exWeekEarned, cur)}) toward your weekly target.
              </p>
            </div>

            <div className="rounded-2xl bg-[#F9E6BE]/70 p-4 dark:border dark:border-[#52452E] dark:bg-[#3A3122]">
              <p className="text-xs font-bold text-rose-700 dark:text-rose-300">
                Unmade · -{formatCurrency(exMonMissed, cur)}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4A3F2B] dark:text-[#E0D3B8]">
                <strong>Money missed on past days.</strong> Monday ended{' '}
                {formatCurrency(exMonMissed, cur)} short of {formatCurrency(dailyMinimum, cur)}.
                Today is <strong>never</strong> counted here yet because your day isn’t over!
              </p>
            </div>

            <div className="rounded-2xl bg-[#DFEEC7]/75 p-4 dark:border dark:border-[#364B33] dark:bg-[#243222]">
              <p className="text-xs font-bold text-[#11684E] dark:text-[#8CE3CB]">
                Net balance · Are you caught up?
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#2C4228] dark:text-[#CBE0C8]">
                <strong>Extra earnings minus missed money.</strong> If you later have a great{' '}
                {formatCurrency(exGoodDayTotal, cur)} day (+{formatCurrency(exExtraBoost, cur)}{' '}
                extra), your Net balance improves to{' '}
                <strong className="tabular-nums">{formatCurrency(exNewNet, cur, true)}</strong> —
                showing you’re catching back up!
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-2xl bg-[#F5F7FA] px-4 py-3 text-xs leading-relaxed text-[#4C5870] dark:border dark:border-[#242B40] dark:bg-[#121725] dark:text-[#A8B4CC]">
            <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[#1B7A7E] dark:text-[#8CE3CB]" />
            <p>
              <strong className="text-[#161B2E] dark:text-[#F2F5FA]">
                Why show both Unmade and Net balance?
              </strong>{' '}
              So you stay honest about days you missed (<em>Unmade</em>) while still feeling great
              when extra hustle or day-off bonuses wipe out the gap (<em>Net balance</em>).
            </p>
          </div>
        </section>

        {/* 3. Real Life Happens — Built for Flexibility */}
        <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-5 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DFEEC7] text-[#36522C] dark:bg-[#243222] dark:text-[#A8CFA0]">
              <HeartHandshake className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#161B2E] sm:text-lg dark:text-[#F2F5FA]">
                Real Life Happens — Easy Everyday Tools
              </h2>
              <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
                Adjust your plan anytime in one tap without messing up your numbers
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-2xl bg-[#F5F7FA] p-4 dark:border dark:border-[#242B40] dark:bg-[#121725]">
              <Coffee className="mt-0.5 h-4 w-4 shrink-0 text-[#1B7A7E] dark:text-[#8CE3CB]" />
              <div>
                <h3 className="text-xs font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                  Take 1, 2, or more days off
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#54607A] dark:text-[#98A4BC]">
                  Pick your usual days off in <strong>Settings</strong> (like Sun off, Sat &amp; Sun
                  off, or any days you want). Need an extra day off this week? Tap that day and
                  press <strong>Set as Day Off</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl bg-[#F5F7FA] p-4 dark:border dark:border-[#242B40] dark:bg-[#121725]">
              <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#3156A8] dark:text-[#93B4FF]" />
              <div>
                <h3 className="text-xs font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                  Sick day or holiday? No penalty
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#54607A] dark:text-[#98A4BC]">
                  Tap <strong>Sick / Holiday</strong> on any day to make its goal{' '}
                  {formatCurrency(0, cur)}. It won’t count as a missed day and won’t break your
                  streak.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl bg-[#F5F7FA] p-4 dark:border dark:border-[#242B40] dark:bg-[#121725]">
              <Flame className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <div>
                <h3 className="text-xs font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                  Forgot yesterday? Or want a different goal?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#54607A] dark:text-[#98A4BC]">
                  Tap any day on the week calendar to add a forgotten shift, edit an entry, or tap{' '}
                  <strong>Change</strong> to adjust just that day’s target. Made a typo? Tap{' '}
                  <strong>Undo</strong> right on the bottom bar.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl bg-[#F5F7FA] p-4 dark:border dark:border-[#242B40] dark:bg-[#121725]">
              <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-[#11684E] dark:text-[#8CE3CB]" />
              <div>
                <h3 className="text-xs font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                  Works offline &amp; syncs across your devices
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#54607A] dark:text-[#98A4BC]">
                  Log shifts even with no signal — it saves instantly on your phone. Create a free
                  account anytime to keep your phone and computer synced privately, with full
                  password and sign-out controls in Settings.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Open App & Put It on Your Home Screen */}
        <section className="rounded-[24px] border border-[#2A334B] bg-[#20273C] p-5 text-white shadow-xs sm:p-6 dark:border-[#274B52] dark:bg-[#193338]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#8CE3CB]/20 text-[#8CE3CB]">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">Keep more2day One Tap Away</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Open{' '}
                  <a
                    href="https://more2day.com/"
                    className="font-semibold text-[#8CE3CB] underline underline-offset-2 hover:opacity-90"
                  >
                    https://more2day.com/
                  </a>{' '}
                  on your phone and add it to your home screen: <strong>iPhone Safari</strong>{' '}
                  (Share → Add to Home Screen) or <strong>Android Chrome</strong> (Menu → Install
                  app).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onBackToApp}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#8CE3CB] px-5 text-xs font-semibold text-[#141926] transition hover:bg-[#76D8BD]"
            >
              <span>Start Using more2day</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
