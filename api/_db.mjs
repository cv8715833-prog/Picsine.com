import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './_schema.mjs';

export const createPool = () => {
  if (!globalThis._postgresPool) {
    const databaseUrl = (process.env.DATABASE_URL || '').trim();
    const useSsl =
      process.env.SQL_SSL === 'true' ||
      (Boolean(databaseUrl) &&
        !databaseUrl.includes('localhost') &&
        !databaseUrl.includes('127.0.0.1'));

    globalThis._postgresPool = databaseUrl
      ? new Pool({
          connectionString: databaseUrl,
          ssl: useSsl ? { rejectUnauthorized: false } : undefined,
          max: process.env.VERCEL ? 3 : 10,
          connectionTimeoutMillis: 15000,
        })
      : new Pool({
          host: process.env.SQL_HOST,
          user: process.env.SQL_USER,
          password: process.env.SQL_PASSWORD,
          database: process.env.SQL_DB_NAME,
          ssl: process.env.SQL_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
          max: process.env.VERCEL ? 3 : 10,
          connectionTimeoutMillis: 15000,
        });

    globalThis._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return globalThis._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
