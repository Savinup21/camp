// App database: expo-sqlite, opened once, migrated on open.
import { openDatabaseAsync } from 'expo-sqlite';
import type { Db } from './driver';
import { migrate } from './schema';

const DB_NAME = 'camp.db';
let opening: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!opening) {
    opening = (async () => {
      const db = await openDatabaseAsync(DB_NAME);
      await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      const adapter: Db = {
        execAsync: (sql) => db.execAsync(sql),
        runAsync: (sql, params) => db.runAsync(sql, params),
        getAllAsync: (sql, params) => db.getAllAsync(sql, params),
        getFirstAsync: (sql, params) => db.getFirstAsync(sql, params),
        withTransactionAsync: (task) => db.withTransactionAsync(task),
      };
      await migrate(adapter);
      return adapter;
    })();
  }
  return opening;
}
