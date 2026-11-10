// Minimal async SQL surface. expo-sqlite's SQLiteDatabase satisfies it in the app;
// tests use a sql.js adapter (see __tests__/db/sqljs.ts).
export type SqlValue = string | number | null;

export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlValue[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: SqlValue[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export const nowIso = (): string => new Date().toISOString();

const depth = new WeakMap<Db, number>();
/** Re-entrant transaction: an inner call joins the outer one (SQLite has no nested BEGIN). */
export async function inTx(db: Db, task: () => Promise<void>): Promise<void> {
  const d = depth.get(db) ?? 0;
  if (d > 0) {
    depth.set(db, d + 1);
    try { await task(); } finally { depth.set(db, (depth.get(db) ?? 1) - 1); }
    return;
  }
  depth.set(db, 1);
  try { await db.withTransactionAsync(task); } finally { depth.set(db, 0); }
}
