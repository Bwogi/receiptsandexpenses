import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isAdminEmail, verifyActiveUserSession } from '../_lib/auth.js';
import { getPool } from '../_lib/db.js';
import { sendJson } from '../_lib/http.js';

interface StoredAppState {
  settings?: {
    dailyMinimum?: number;
    workdaysPerWeek?: number;
  };
  days?: Record<
    string,
    {
      date?: string;
      entries?: Array<{ amount?: number }>;
    }
  >;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const activeUser = await verifyActiveUserSession(req, res);
    if (!activeUser) {
      sendJson(res, 401, { error: 'Not authenticated.' });
      return;
    }

    if (!isAdminEmail(activeUser.email)) {
      sendJson(res, 403, { error: 'Admin access required.' });
      return;
    }

    const { rows } = await getPool().query<{
      id: string;
      email: string;
      display_name: string;
      created_at: string;
      updated_at: string | null;
      data: StoredAppState | null;
    }>(`
      SELECT
        u.id,
        u.email,
        u.display_name,
        u.created_at::text AS created_at,
        s.updated_at::text AS updated_at,
        s.data
      FROM users u
      LEFT JOIN user_app_state s ON s.user_id = u.id
      ORDER BY u.created_at DESC
    `);

    const now = new Date();
    const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    // Build last 14 calendar days series
    const seriesKeys: string[] = [];
    const seriesMap = new Map<string, { date: string; signups: number; activeLoggers: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = toUtcDateKey(d);
      seriesKeys.push(key);
      seriesMap.set(key, { date: key, signups: 0, activeLoggers: 0 });
    }

    let newUsersLast7d = 0;
    let activatedUsers = 0;
    let retained3PlusDays = 0;
    let retained5PlusDays = 0;
    let activeLast7d = 0;
    let totalEntries = 0;
    let totalTrackedAmount = 0;

    const recentUsers = rows.map((row) => {
      const createdDate = new Date(row.created_at);
      const createdKey = toUtcDateKey(createdDate);
      if (createdDate.getTime() >= sevenDaysAgoMs) {
        newUsersLast7d++;
      }
      const signupBucket = seriesMap.get(createdKey);
      if (signupBucket) {
        signupBucket.signups++;
      }

      const daysObj = row.data?.days ?? {};
      let distinctDaysLogged = 0;
      let userEntries = 0;
      let userTrackedAmount = 0;
      let loggedInLast7d = false;

      for (const [dateKey, record] of Object.entries(daysObj)) {
        const entries = Array.isArray(record?.entries) ? record.entries : [];
        if (entries.length === 0) continue;

        distinctDaysLogged++;
        userEntries += entries.length;
        for (const e of entries) {
          if (typeof e?.amount === 'number' && Number.isFinite(e.amount) && e.amount > 0) {
            userTrackedAmount += e.amount;
          }
        }

        const bucket = seriesMap.get(dateKey);
        if (bucket) {
          bucket.activeLoggers++;
        }

        const dayTs = Date.parse(`${dateKey}T12:00:00Z`);
        if (Number.isFinite(dayTs) && dayTs >= sevenDaysAgoMs) {
          loggedInLast7d = true;
        }
      }

      const updatedTs = row.updated_at ? Date.parse(row.updated_at) : 0;
      if (loggedInLast7d || (Number.isFinite(updatedTs) && updatedTs >= sevenDaysAgoMs)) {
        activeLast7d++;
      }

      if (distinctDaysLogged >= 1) activatedUsers++;
      if (distinctDaysLogged >= 3) retained3PlusDays++;
      if (distinctDaysLogged >= 5) retained5PlusDays++;

      totalEntries += userEntries;
      totalTrackedAmount = Math.round((totalTrackedAmount + userTrackedAmount) * 100) / 100;

      return {
        email: row.email,
        displayName: row.display_name || '',
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        distinctDaysLogged,
        totalEntries: userEntries,
        totalTrackedAmount: Math.round(userTrackedAmount * 100) / 100,
        dailyMinimum: row.data?.settings?.dailyMinimum ?? 300,
        workdaysPerWeek: row.data?.settings?.workdaysPerWeek ?? 6,
      };
    });

    const totalUsers = rows.length;
    const activationRate = totalUsers > 0 ? Math.round((activatedUsers / totalUsers) * 100) : 0;
    const retention5dRate =
      activatedUsers > 0 ? Math.round((retained5PlusDays / activatedUsers) * 100) : 0;

    sendJson(res, 200, {
      generatedAt: now.toISOString(),
      summary: {
        totalUsers,
        newUsersLast7d,
        activatedUsers,
        activationRate,
        retained3PlusDays,
        retained5PlusDays,
        retention5dRate,
        activeLast7d,
        totalEntries,
        totalTrackedAmount,
      },
      dailySeries: seriesKeys.map((k) => seriesMap.get(k)!),
      recentUsers: recentUsers.slice(0, 30),
    });
  } catch (err) {
    console.error('[api/admin/metrics] Error:', err);
    sendJson(res, 500, { error: 'Could not load growth metrics.' });
  }
}
