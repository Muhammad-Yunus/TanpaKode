import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.ts';

const dbHost = process.env.DB_HOST;
const dbPort = Number(process.env.DB_PORT || 5432);
const dbName = process.env.DB_NAME;
const dbUser = process.env.DB_USER;
const dbPassword = process.env.DB_PASSWORD;
const dbSsl = process.env.DB_SSL === 'false' ? false : ('require' as const);
const fallbackUrl = process.env.DATABASE_URL;

if ((!dbHost || !dbName || !dbUser || !dbPassword) && !fallbackUrl) {
  throw new Error(
    'Database environment variables (DB_HOST, DB_NAME, DB_USER, DB_PASSWORD) are required.'
  );
}

export const pgClient =
  dbHost && dbName && dbUser && dbPassword
    ? postgres({
        host: dbHost,
        port: dbPort,
        database: dbName,
        username: dbUser,
        password: dbPassword,
        ssl: dbSsl,
        prepare: false,
        max: 10,
        idle_timeout: 20,
        max_lifetime: 1800,
        connect_timeout: 15,
      })
    : postgres(fallbackUrl!, {
        ssl: dbSsl,
        prepare: false,
        max: 10,
        idle_timeout: 20,
        max_lifetime: 1800,
        connect_timeout: 15,
      });

export const db = drizzle(pgClient, { schema });
