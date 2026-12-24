import pg from 'pg';

const { Pool } = pg;

type PgPool = InstanceType<typeof Pool>;

let poolInstance: PgPool | null = null;
let schemaReadyPromise: Promise<void> | null = null;

function buildConnectionConfig(): pg.PoolConfig {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (!rawUrl) {
    throw new Error('DATABASE_URL environment variable is not configured.');
  }

  let connectionString = rawUrl;
  let isLocal = false;

  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
    parsed.searchParams.delete('sslmode');
    connectionString = parsed.toString();
  } catch {
    // Fall back to raw URL if URL parsing fails
  }

  return {
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 8_000,
  };
}

export function getPool(): PgPool {
  if (!poolInstance) {
    poolInstance = new Pool(buildConnectionConfig());
    poolInstance.on('error', (err) => {
      console.error('[db] Unexpected idle client error:', err.message);
    });
  }
  return poolInstance;
}

export async function ensureSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    const pool = getPool();
    schemaReadyPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          display_name TEXT NOT NULL DEFAULT '',
          token_version INT NOT NULL DEFAULT 1,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 1;
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS user_app_state (
          user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS auth_rate_limits (
          key TEXT PRIMARY KEY,
          attempts INT NOT NULL DEFAULT 1,
          window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          blocked_until TIMESTAMPTZ
        );
      `);
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}
