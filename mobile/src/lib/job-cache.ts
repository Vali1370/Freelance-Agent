import * as SQLite from "expo-sqlite";

export type CachedJob = {
  id: string;
  title: string;
  source: string;
  category: string;
  status: string;
  url: string;
  published_at: string | null;
};

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function database(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = (async () => {
      const db = await SQLite.openDatabaseAsync("freelance-agent.db");
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS cached_jobs (
          user_id TEXT NOT NULL,
          job_id TEXT NOT NULL,
          payload TEXT NOT NULL,
          cached_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (user_id, job_id)
        );
      `);
      return db;
    })();
  }
  return databasePromise;
}

export async function readCachedJobs(userId: string): Promise<CachedJob[]> {
  try {
    const db = await database();
    const rows = await db.getAllAsync<{ payload: string }>(
      "SELECT payload FROM cached_jobs WHERE user_id = ? ORDER BY cached_at DESC LIMIT 50",
      userId,
    );
    return rows.flatMap((row) => {
      try {
        const job = JSON.parse(row.payload) as CachedJob;
        return job && typeof job.id === "string" ? [job] : [];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

export async function saveCachedJobs(userId: string, jobs: CachedJob[]): Promise<void> {
  try {
    const db = await database();
    await db.withTransactionAsync(async () => {
      await db.runAsync("DELETE FROM cached_jobs WHERE user_id = ?", userId);
      for (const job of jobs.slice(0, 50)) {
        await db.runAsync(
          "INSERT OR REPLACE INTO cached_jobs (user_id, job_id, payload, cached_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)",
          userId,
          job.id,
          JSON.stringify(job),
        );
      }
    });
  } catch {
    // A cache failure must never block live job loading.
  }
}
