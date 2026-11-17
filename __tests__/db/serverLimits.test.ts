// Every value the app can store must pass the server's CHECK constraints: sync stops at the first rejected row,
// so one bad row would fail every later backup.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import * as repo from '../../src/db/repos';
import { migrate } from '../../src/db/schema';
import { SPLIT_SWAPS } from '../../src/state/hub';
import type { FoodEntry } from '../../src/nutrition/types';
import { memoryDb } from './sqljs';

const dir = join(__dirname, '../../supabase/migrations');
const files = readdirSync(dir).sort();
/** The newest migration text that mentions `marker` — the definition in force. */
const latest = (marker: string) => [...files].reverse().map((f) => readFileSync(join(dir, f), 'utf8')).find((t) => t.includes(marker))!;

describe('server limits match what the app stores', () => {
  it('day_choices.kind accepts every swap option, push/pull included', async () => {
    const sql = latest('day_choices_kind_check');
    const db = await memoryDb();
    await migrate(db);
    for (const o of Object.values(SPLIT_SWAPS).flat()) {
      await repo.setDayChoice(db, '2026-11-10', { kind: o.kind, variant: o.variant ?? null });
      const row = await db.getFirstAsync<{ kind: string }>('SELECT kind FROM day_choices WHERE deleted_at IS NULL', []);
      expect(sql).toContain(`'${row!.kind}'`);
    }
  });

  it('food kcal ceiling covers the biggest portion the app allows (2000 g of a 900 kcal/100 g food)', () => {
    const sql = latest('food_entries_kcal_check');
    const max = Number(/kcal <= (\d+)/.exec(sql.slice(sql.indexOf('food_entries_kcal_check')))![1]);
    expect(max).toBeGreaterThanOrEqual(2000 * 9);
  });

  it('food names are cut to the server limit (200) when saved', async () => {
    const db = await memoryDb();
    await migrate(db);
    const e: FoodEntry = {
      id: 'f1', date: '2026-11-10', meal: 'lunch', name: 'x'.repeat(260), source: 'usda', grams: 100, kcal: 100,
      proteinG: 1, carbsG: 1, fatG: 1, loggedAt: '2026-11-10T12:00:00.000Z',
    };
    await repo.saveFoodEntry(db, e);
    const row = await db.getFirstAsync<{ name: string }>('SELECT name FROM food_entries', []);
    expect(row!.name).toHaveLength(200);
  });
});
