import * as repo from '../../src/db/repos';
import { migrate } from '../../src/db/schema';
import { SYNC_TABLES } from '../../src/sync/engine';
import { memoryDb } from '../db/sqljs';

describe('goal + cardio storage (v7)', () => {
  it('one live goal, edited in place, cleared by soft delete', async () => {
    const db = await memoryDb();
    await migrate(db);
    expect(await repo.getNutritionGoal(db)).toBeNull();
    const g = { goal: 'lose_fat' as const, sex: 'male' as const, ageYears: 24, heightCm: 178, activity: 'active' as const, targetWeightKg: 72, timelineWeeks: 10 };
    await repo.saveNutritionGoal(db, g, '2026-11-09T10:00:00.000Z', () => 'g1');
    await repo.saveNutritionGoal(db, { ...g, goal: 'maintain', targetWeightKg: undefined, timelineWeeks: undefined, customKcal: 2600 }, '2026-11-09T11:00:00.000Z', () => 'g2');
    expect(await repo.getNutritionGoal(db)).toEqual({ goal: 'maintain', sex: 'male', ageYears: 24, heightCm: 178, activity: 'active', customKcal: 2600 });
    expect(await db.getAllAsync('SELECT id FROM nutrition_goal', [])).toEqual([{ id: 'g1' }]);
    await repo.clearNutritionGoal(db);
    expect(await repo.getNutritionGoal(db)).toBeNull();
  });
  it('cardio log by date, soft delete; both tables sync', async () => {
    const db = await memoryDb();
    await migrate(db);
    const c = { id: 'c1', date: '2026-11-09', type: 'run' as const, durationMin: 30, intensity: 'moderate' as const, kcal: 315, manual: false, burn: true, loggedAt: '2026-11-09T07:00:00.000Z' };
    await repo.saveCardio(db, c);
    await repo.saveCardio(db, { ...c, id: 'c2', type: 'other', customName: 'Pads', kcal: 400, manual: true });
    expect(await repo.getCardio(db, '2026-11-09')).toEqual([c, { ...c, id: 'c2', type: 'other', customName: 'Pads', kcal: 400, manual: true }]);
    await repo.deleteCardio(db, 'c1');
    expect((await repo.getCardio(db, '2026-11-09')).map((x) => x.id)).toEqual(['c2']);
    expect(SYNC_TABLES.map((t) => t.name)).toEqual(expect.arrayContaining(['nutrition_goal', 'cardio_entries']));
  });
});
