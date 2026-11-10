import { generateWeek } from '../../src/engine';
import type { Db } from '../../src/db/driver';
import * as repo from '../../src/db/repos';
import { ALL_TABLES, migrate } from '../../src/db/schema';
import { getSyncStatus, LOCAL_ONLY_TABLES, resetSyncCursors, syncAll, upsertSql, SYNC_TABLES, type Remote, type Row } from '../../src/sync/engine';
import { enqueue, flush, peek } from '../../src/analytics/queue';
import { BOXER, BOXER_SPORT, camp, WEEK_START } from '../engine/fixtures';
import { memoryDb } from './sqljs';

/** In-memory server mimicking the Postgres LWW trigger + server_updated_at. */
function fakeServer(): Remote & { tables: Map<string, Map<string, Row>>; fail: boolean } {
  let clock = 0;
  const tables = new Map<string, Map<string, Row>>();
  const t = (name: string) => { if (!tables.has(name)) tables.set(name, new Map()); return tables.get(name)!; };
  return {
    tables,
    fail: false,
    async upsert(table, rows) {
      if (this.fail) throw new Error('offline');
      for (const r of rows) {
        const cur = t(table).get(String(r.id));
        if (cur && String(cur.updated_at) >= String(r.updated_at)) continue; // LWW: newer wins, exact tie keeps what's there
        clock++;
        t(table).set(String(r.id), { ...r, server_updated_at: new Date(Date.UTC(2026, 0, 1, 0, 0, clock)).toISOString() });
      }
    },
    async pullSince(table, cursor) {
      if (this.fail) throw new Error('offline');
      return [...t(table).values()].filter((r) => !cursor || Date.parse(String(r.server_updated_at)) > Date.parse(cursor));
    },
  };
}

async function device(): Promise<Db> {
  const db = await memoryDb();
  await migrate(db);
  return db;
}

describe('sync', () => {
  it('pushes everything once, then only changes', async () => {
    const a = await device();
    const server = fakeServer();
    await repo.saveProfile(a, { ...BOXER, planStartDate: WEEK_START });
    await repo.replaceSportSessions(a, BOXER_SPORT);
    const first = await syncAll(a, server);
    expect(first.pushed).toBe(1 + BOXER_SPORT.length);
    expect(server.tables.get('sport_sessions')?.size).toBe(BOXER_SPORT.length);
    const second = await syncAll(a, server);
    expect(second.pushed).toBe(0);
    await repo.kvSet(a, 'unrelated', 'x');
    await repo.saveProfile(a, { ...BOXER, units: 'lb', planStartDate: WEEK_START });
    expect((await syncAll(a, server)).pushed).toBe(1);
  });

  it('restores a fresh install from the server (reinstall)', async () => {
    const a = await device();
    const server = fakeServer();
    await repo.saveProfile(a, { ...BOXER, planStartDate: WEEK_START });
    await repo.replaceSportSessions(a, BOXER_SPORT);
    await repo.saveCheckIn(a, { id: 'ci', date: WEEK_START, hardSportLast24h: true, soreness: 3, energy: 4, pain: null });
    const [plan] = generateWeek({ profile: BOXER, sportSessions: BOXER_SPORT, logs: [], weekStart: WEEK_START });
    await repo.startWorkout(a, plan, '2026-11-13T18:00:00.000Z');
    await repo.logSet(a, { id: 's1', sessionId: plan.id, exerciseId: plan.exercises[0].exerciseId, setIndex: 0, reps: 5, load: 80, rir: 2, completedAt: '2026-11-13T18:05:00.000Z' });
    await syncAll(a, server);

    const b = await device();
    await syncAll(b, server);
    expect(await repo.getProfile(b)).toEqual(await repo.getProfile(a));
    expect(await repo.getSportSessions(b)).toEqual(BOXER_SPORT);
    expect(await repo.getCheckIns(b)).toHaveLength(1);
    expect(await repo.getLoggedSets(b)).toEqual(await repo.getLoggedSets(a));
    expect((await repo.getWorkouts(b))[0].plan).toEqual(plan);
  });

  it('last write wins in both directions; tombstones propagate', async () => {
    const server = fakeServer();
    const a = await device();
    const b = await device();
    await repo.replaceSportSessions(a, BOXER_SPORT);
    await syncAll(a, server);
    await syncAll(b, server);

    // b removes a session (soft delete) later than a's edit of another
    await new Promise((r) => setTimeout(r, 5));
    await repo.replaceSportSessions(b, BOXER_SPORT.slice(1));
    await syncAll(b, server);
    await syncAll(a, server);
    expect(await repo.getSportSessions(a)).toEqual(BOXER_SPORT.slice(1));

    // an older remote copy never overwrites a newer local one
    const row = (await a.getFirstAsync<Row>('SELECT * FROM sport_sessions WHERE id = ?', [BOXER_SPORT[1].id]))!;
    await a.runAsync(upsertSql(SYNC_TABLES[1]), SYNC_TABLES[1].columns.map((c) => (c === 'updated_at' ? '2000-01-01T00:00:00.000Z' : c === 'intensity' ? 'moderate' : row[c])));
    expect((await repo.getSportSessions(a)).find((s) => s.id === BOXER_SPORT[1].id)?.intensity).toBe(BOXER_SPORT[1].intensity);
  });

  it('v1 data restores on a new phone: runs + frozen plans, one-week changes, check-in overrides, camp end', async () => {
    const a = await device();
    const server = fakeServer();
    await repo.saveProfile(a, { ...BOXER, planStartDate: WEEK_START });
    await repo.addWeekOverride(a, { id: 'o1', weekStart: WEEK_START, op: 'drop', sportSessionId: BOXER_SPORT[0].id });
    await repo.saveCheckIn(a, { id: 'ci', date: WEEK_START, hardSportLast24h: true, hardSoon: true, soreness: 5, energy: 1, pain: null });
    await repo.setOverrideRed(a, WEEK_START, true);
    await repo.saveCamp(a, { ...camp('2027-01-10'), endedAt: '2026-12-01' });
    await repo.saveCampNote(a, 'c1', 'only here');
    const [plan] = generateWeek({ profile: BOXER, sportSessions: BOXER_SPORT, logs: [], weekStart: WEEK_START });
    await repo.startWorkout(a, plan, '2026-11-13T18:00:00.000Z');
    await repo.logSet(a, { id: 's1', sessionId: plan.id, exerciseId: plan.exercises[0].exerciseId, setIndex: 0, reps: 5, load: 80, rir: 2, completedAt: '2026-11-13T18:05:00.000Z' });
    await repo.finishWorkout(a, plan.id, '2026-11-13T18:40:00.000Z');
    await syncAll(a, server);

    const b = await device();
    await syncAll(b, server);
    expect(await repo.getWorkouts(b)).toEqual(await repo.getWorkouts(a));
    expect(await repo.getWeekOverrides(b)).toEqual(await repo.getWeekOverrides(a));
    expect(await repo.getCheckIn(b, WEEK_START)).toEqual(await repo.getCheckIn(a, WEEK_START));
    expect((await repo.getActiveCamp(b))?.endedAt).toBe('2026-12-01');
    expect(await repo.getCampNote(b, 'c1')).toBeNull();
    expect(await repo.getLoggedSets(b)).toEqual(await repo.getLoggedSets(a));
  });

  it('food entries round-trip to a new phone, deletions included; food caches never leave', async () => {
    const a = await device();
    const server = fakeServer();
    const base = { date: '2026-11-09', meal: 'lunch' as const, name: 'Rice', source: 'usda' as const, sourceId: '1', grams: 200, kcal: 260, proteinG: 5.4, carbsG: 56.4, fatG: 0.6, loggedAt: '2026-11-09T12:00:00.000Z' };
    await repo.saveFoodEntry(a, { ...base, id: 'f1', note: 'after sparring' });
    await repo.saveFoodEntry(a, { ...base, id: 'f2' });
    await repo.deleteFoodEntry(a, 'f2');
    await repo.cacheFoods(a, [{ key: 'usda:1', source: 'usda', sourceId: '1', name: 'Rice', per100: { kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3 } }]);
    await syncAll(a, server);
    expect(server.tables.has('food_cache')).toBe(false);
    const b = await device();
    await syncAll(b, server);
    expect(await repo.getFoodEntries(b, '2026-11-09')).toEqual(await repo.getFoodEntries(a, '2026-11-09'));
    expect((await repo.getFoodEntries(b, '2026-11-09')).map((e) => e.id)).toEqual(['f1']);
    expect(await repo.recentFoods(b)).toEqual([]);
  });

  it('camp notes never leave the device', async () => {
    const a = await device();
    const server = fakeServer();
    await repo.saveCamp(a, camp('2027-01-10'));
    await repo.saveCampNote(a, 'c1', 'private note');
    await syncAll(a, server);
    const remote = [...server.tables.get('camps')!.values()][0];
    expect(remote.event_date).toBe('2027-01-10');
    expect(JSON.stringify([...server.tables.entries()])).not.toContain('private note');
    expect(server.tables.has('camp_notes')).toBe(false);
    for (const t of LOCAL_ONLY_TABLES) expect(SYNC_TABLES.map((x) => x.name)).not.toContain(t);
  });

  it('offline: throws, cursors untouched, error + backoff recorded, next sync catches up and clears it', async () => {
    const a = await device();
    const server = fakeServer();
    await repo.replaceSportSessions(a, BOXER_SPORT);
    const cursorOf = async () => (await a.getFirstAsync<{ push_cursor: string | null }>("SELECT push_cursor FROM sync_state WHERE table_name = 'sport_sessions'", []))?.push_cursor ?? null;
    server.fail = true;
    const t0 = '2026-11-09T10:00:00.000Z';
    await expect(syncAll(a, server, () => t0)).rejects.toThrow('offline');
    expect(await cursorOf()).toBeNull();
    let st = await getSyncStatus(a);
    expect(st).toMatchObject({ lastOkAt: null, lastError: 'offline', attempts: 1, backoffUntil: '2026-11-09T10:00:15.000Z' });
    await expect(syncAll(a, server, () => t0)).rejects.toThrow('offline');
    expect((await getSyncStatus(a)).backoffUntil).toBe('2026-11-09T10:00:30.000Z'); // exponential
    server.fail = false;
    await syncAll(a, server, () => '2026-11-09T10:05:00.000Z');
    st = await getSyncStatus(a);
    expect(st).toMatchObject({ lastOkAt: '2026-11-09T10:05:00.000Z', lastError: null, attempts: 0, backoffUntil: null });
    expect(server.tables.get('sport_sessions')?.size).toBe(BOXER_SPORT.length);
    expect(await cursorOf()).not.toBeNull();
    await resetSyncCursors(a);
    expect(await cursorOf()).toBeNull();
  });
});

describe('analytics queue', () => {
  it('queues offline and flushes in order, keeping events on failure', async () => {
    const db = await device();
    for (let i = 0; i < 60; i++) await enqueue(db, `e${i}`, 'onboarding_step_viewed', { step: i }, `2026-11-08T10:00:${String(i).padStart(2, '0')}.000Z`);
    await expect(flush(db, async () => { throw new Error('offline'); })).rejects.toThrow();
    expect(await peek(db, 100)).toHaveLength(60);
    const seen: string[] = [];
    expect(await flush(db, async (b) => { seen.push(...b.map((e) => e.id)); })).toBe(60);
    expect(seen[0]).toBe('e0');
    expect(await peek(db)).toHaveLength(0);
  });
});

describe('wipe', () => {
  it('deletes every row of every table', async () => {
    const db = await device();
    await repo.saveProfile(db, { ...BOXER, planStartDate: WEEK_START });
    await repo.kvSet(db, 'x', '1');
    await enqueue(db, 'e', 'onboarding_completed');
    await repo.wipeAll(db, ALL_TABLES);
    for (const t of ALL_TABLES) {
      const n = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`, []);
      expect(n?.n).toBe(0);
    }
  });
});
