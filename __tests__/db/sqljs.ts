// sql.js adapter implementing the app's Db surface, for Node tests.
import initSqlJs from 'sql.js';
import type { Db, SqlValue } from '../../src/db/driver';

export async function memoryDb(): Promise<Db> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  const all = <T>(sql: string, params: SqlValue[]): T[] => {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const out: T[] = [];
    while (stmt.step()) out.push(stmt.getAsObject() as T);
    stmt.free();
    return out;
  };
  return {
    execAsync: async (sql) => { db.exec(sql); },
    runAsync: async (sql, params) => { db.run(sql, params); },
    getAllAsync: async <T>(sql: string, params: SqlValue[]) => all<T>(sql, params),
    getFirstAsync: async <T>(sql: string, params: SqlValue[]) => all<T>(sql, params)[0] ?? null,
    withTransactionAsync: async (task) => {
      db.exec('BEGIN');
      try { await task(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}
