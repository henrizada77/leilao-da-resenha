import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { PGlite } from '@electric-sql/pglite';

export interface QueryResultRow {
  [key: string]: unknown;
}

export interface DbAdapter {
  driver: 'postgres' | 'pglite';
  query<T = QueryResultRow>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

let dbInstance: DbAdapter | null = null;

export async function initDatabase(options?: {
  databaseUrl?: string;
  pgliteDir?: string;
  inMemory?: boolean;
}): Promise<DbAdapter> {
  if (dbInstance && !options?.inMemory) {
    return dbInstance;
  }

  const databaseUrl = (options?.databaseUrl ?? process.env.DATABASE_URL ?? '').trim();

  if (databaseUrl && !options?.inMemory) {
    const sslExplicit = process.env.DATABASE_SSL;
    const useSsl =
      sslExplicit === 'true'
        ? true
        : sslExplicit === 'false'
          ? false
          : process.env.NODE_ENV === 'production';

    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 12,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });

    // Verify connection with retries so cold Blueprint Postgres provisioning settles cleanly
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 6; attempt++) {
      try {
        await pool.query('SELECT 1');
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[DB] Tentativa ${attempt}/6 de conectar no PostgreSQL falhou; aguardando...`);
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
    if (lastErr) {
      await pool.end().catch(() => {});
      throw lastErr;
    }

    const adapter: DbAdapter = {
      driver: 'postgres',
      async query<T = QueryResultRow>(sql: string, params?: unknown[]) {
        const res = await pool.query(sql, params);
        return { rows: res.rows as T[] };
      },
      async exec(sql: string) {
        await pool.query(sql);
      },
      async close() {
        await pool.end();
      },
    };

    dbInstance = adapter;
    return adapter;
  }

  // Embedded PostgreSQL (PGlite) for zero-setup local dev & tests with identical Postgres SQL dialect
  const pgliteDir = options?.inMemory
    ? undefined
    : path.resolve(options?.pgliteDir ?? process.env.PGLITE_DATA_DIR ?? './data/pglite');

  if (pgliteDir) {
    fs.mkdirSync(path.dirname(pgliteDir), { recursive: true });
  }

  const pglite = pgliteDir ? new PGlite(pgliteDir) : new PGlite();
  await pglite.waitReady;

  const adapter: DbAdapter = {
    driver: 'pglite',
    async query<T = QueryResultRow>(sql: string, params?: unknown[]) {
      const res = await pglite.query<T>(sql, params);
      return { rows: res.rows };
    },
    async exec(sql: string) {
      await pglite.exec(sql);
    },
    async close() {
      await pglite.close();
    },
  };

  if (!options?.inMemory) {
    dbInstance = adapter;
  }
  return adapter;
}

export function getDatabase(): DbAdapter {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return dbInstance;
}

export function resetDatabaseInstance(): void {
  dbInstance = null;
}
