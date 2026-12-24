import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Flame,
  Loader2,
  RefreshCw,
  Shield,
  TrendingUp,
  Users,
} from 'lucide-react';
import { fetchAdminMetrics, type AdminMetricsResponse } from '../../lib/api';
import { formatCurrency } from '../../lib/dates';
import { KpiCard } from '../ui/KpiCard';
import { ProgressRing } from '../ui/ProgressRing';

export function AnalyticsView() {
  const [metrics, setMetrics] = useState<AdminMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminMetrics();
      setMetrics(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load growth metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  if (loading && !metrics) {
    return (
      <div className="flex min-h-[260px] items-center justify-center gap-2 rounded-[24px] border border-slate-200/70 bg-white text-xs font-semibold text-[#64708A] dark:border-[#262E43] dark:bg-[#171C2B] dark:text-[#8E9AB2]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading retention metrics…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-[24px] border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
        <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">{error}</p>
        <button
          type="button"
          onClick={() => void loadMetrics()}
          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white dark:bg-[#8CE3CB] dark:text-[#141926]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  if (!metrics) return null;

  const { summary, dailySeries, recentUsers } = metrics;
  const maxActivity = Math.max(
    1,
    ...dailySeries.map((d) => Math.max(d.signups, d.activeLoggers))
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F7F4] px-3 py-1 text-xs font-semibold text-[#11684E] dark:bg-[#193338] dark:text-[#8CE3CB]">
            <Shield className="h-3.5 w-3.5" />
            <span>Owner Analytics · Live Railway Postgres</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#161B2E] sm:text-3xl dark:text-[#F2F5FA]">
            Growth &amp; Retention
          </h1>
          <p className="mt-1 text-xs text-[#64708A] sm:text-sm dark:text-[#8E9AB2]">
            North Star metric: users who log shifts on 5+ distinct days (ready for Pro conversion)
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadMetrics()}
          disabled={loading}
          className="inline-flex h-10 self-start items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-4 text-xs font-semibold text-[#161B2E] shadow-xs transition hover:bg-slate-50 disabled:opacity-50 sm:self-auto dark:border-[#2A3248] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#1F2537]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* 4 Pastel KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          tone="periwinkle"
          icon={<Users className="h-3.5 w-3.5" />}
          label="Total Accounts"
          value={String(summary.totalUsers)}
          footer={`+${summary.newUsersLast7d} signed up in last 7 days`}
        />

        <KpiCard
          tone="aqua"
          icon={<Activity className="h-3.5 w-3.5" />}
          label="Activated (1+ Day)"
          value={String(summary.activatedUsers)}
          rightVisual={
            <ProgressRing
              percent={summary.activationRate}
              label={`${summary.activationRate}%`}
              size={46}
              strokeWidth={4.5}
            />
          }
          footer={`${summary.activeLast7d} active in last 7 days`}
        />

        <KpiCard
          tone="sage"
          icon={<Flame className="h-3.5 w-3.5" />}
          label="5+ Day Retained"
          value={String(summary.retained5PlusDays)}
          rightVisual={
            <ProgressRing
              percent={summary.retention5dRate}
              label={`${summary.retention5dRate}%`}
              size={46}
              strokeWidth={4.5}
            />
          }
          footer={`${summary.retained3PlusDays} users at 3+ days`}
        />

        <KpiCard
          tone="sand"
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="Volume Tracked"
          value={formatCurrency(summary.totalTrackedAmount, '$')}
          footer={`${summary.totalEntries.toLocaleString('en-US')} total shifts logged`}
        />
      </section>

      {/* 14-Day Activity & Signup Chart */}
      <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-5 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              Last 14 Days · Signups &amp; Active Loggers
            </h2>
            <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
              Daily count of new accounts (navy) vs. distinct users logging earnings (teal)
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold text-[#54607A] dark:text-[#98A4BC]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1E2438] dark:bg-[#93B4FF]" />
              Signups
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2C8E89] dark:bg-[#8CE3CB]" />
              Active Loggers
            </span>
          </div>
        </div>

        <div className="mt-5 grid h-36 grid-cols-14 items-end gap-1.5 sm:gap-2">
          {dailySeries.map((point) => {
            const signupH = Math.round((point.signups / maxActivity) * 100);
            const activeH = Math.round((point.activeLoggers / maxActivity) * 100);
            const label = point.date.slice(5);
            return (
              <div
                key={point.date}
                title={`${point.date}: ${point.signups} signups, ${point.activeLoggers} active`}
                className="flex h-full flex-col items-center justify-end"
              >
                <div className="flex h-full w-full items-end justify-center gap-0.5">
                  <div
                    className="w-1/2 max-w-[12px] rounded-t-md bg-[#1E2438]/85 transition-all dark:bg-[#93B4FF]"
                    style={{ height: `${Math.max(point.signups > 0 ? 12 : 3, signupH)}%` }}
                  />
                  <div
                    className="w-1/2 max-w-[12px] rounded-t-md bg-[#2C8E89] transition-all dark:bg-[#8CE3CB]"
                    style={{ height: `${Math.max(point.activeLoggers > 0 ? 12 : 3, activeH)}%` }}
                  />
                </div>
                <span className="mt-1.5 text-[9px] font-semibold text-[#7B879E] tabular-nums dark:text-[#7E8BA3]">
                  {label.slice(3)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Per-User Retention Cohort Table */}
      <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-5 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              User Retention Breakdown
            </h2>
            <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
              Watch users reach 5+ logged days — your signal that Pro conversion will stick
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#7B879E] dark:text-[#7E8BA3]">
            Updated {new Date(metrics.generatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-semibold text-[#7B879E] dark:border-[#242B40] dark:text-[#7E8BA3]">
                <th className="pb-2.5 pr-3">User</th>
                <th className="pb-2.5 pr-3">Plan</th>
                <th className="pb-2.5 pr-3">Days Logged</th>
                <th className="pb-2.5 pr-3">Shifts</th>
                <th className="pb-2.5 pr-3">Tracked</th>
                <th className="pb-2.5 text-right">Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#242B40]">
              {recentUsers.map((u) => {
                const stage =
                  u.distinctDaysLogged >= 5
                    ? { label: 'Hooked (5d+)', cls: 'bg-[#E6F7F4] text-[#11684E] dark:bg-[#193338] dark:text-[#8CE3CB]' }
                    : u.distinctDaysLogged >= 1
                      ? { label: 'Activated', cls: 'bg-[#EEF3FD] text-[#3156A8] dark:bg-[#20293E] dark:text-[#93B4FF]' }
                      : { label: 'Signed up', cls: 'bg-[#F3F5F8] text-[#64708A] dark:bg-[#1F2537] dark:text-[#8E9AB2]' };
                return (
                  <tr key={u.email} className="text-[#161B2E] dark:text-[#F2F5FA]">
                    <td className="py-3 pr-3">
                      <p className="font-semibold">{u.displayName || u.email.split('@')[0]}</p>
                      <p className="text-[11px] text-[#7B879E] dark:text-[#7E8BA3]">{u.email}</p>
                    </td>
                    <td className="py-3 pr-3 tabular-nums text-[#54607A] dark:text-[#98A4BC]">
                      {formatCurrency(u.dailyMinimum, '$')}/d × {u.workdaysPerWeek}d
                    </td>
                    <td className="py-3 pr-3 font-bold tabular-nums">{u.distinctDaysLogged}d</td>
                    <td className="py-3 pr-3 tabular-nums">{u.totalEntries}</td>
                    <td className="py-3 pr-3 font-semibold tabular-nums">
                      {formatCurrency(u.totalTrackedAmount, '$')}
                    </td>
                    <td className="py-3 text-right">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${stage.cls}`}>
                        {stage.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
