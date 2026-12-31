import { Pool, type QueryResult, type QueryResultRow } from "pg";

const globalForPg = globalThis as typeof globalThis & {
  freelanceAgentPool?: Pool;
};

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured. Add it to your server environment.");
  }

  const useSsl = process.env.DATABASE_SSL === "true";
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ...(useSsl ? { ssl: { rejectUnauthorized: true } } : {}),
  });
}

/** Reuse one PostgreSQL pool across requests and Next.js hot reloads. */
export function getDbPool(): Pool {
  if (!globalForPg.freelanceAgentPool) {
    globalForPg.freelanceAgentPool = createPool();
  }
  return globalForPg.freelanceAgentPool;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<QueryResult<T>> {
  return getDbPool().query<T>(text, values);
}
