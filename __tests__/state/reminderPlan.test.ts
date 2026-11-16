// Lifting-day reminders (D21): lifting days only, one per day, never in the past, honest copy.
import type { PlannedSession, SportSession } from '../../src/engine/types';
import { parseTime, reminderPlan, timeLabel } from '../../src/lib/reminderPlan';

const ps = (date: string, kind: PlannedSession['kind'] = 'upper', minutes = 45) =>
  ({ id: `${date}-${kind}`, date, kind, phase: 'general', exercises: [], why: '', notes: [], reasons: [], warmup: { steps: [] }, minutes }) as unknown as PlannedSession;
// 2026-11-09 is a Monday (weekday 0).
const hardTue: SportSession = { id: 'h', weekday: 1, intensity: 'hard', timeOfDay: 'pm' };

describe('reminder plan', () => {
  it('parses and labels times', () => {
    expect(parseTime('17:00')).toEqual({ hour: 17, minute: 0 });
    expect(parseTime('25:00')).toBeNull();
    expect(parseTime('off')).toBeNull();
    expect(timeLabel('17:00')).toBe('5pm');
    expect(timeLabel('07:30')).toBe('7:30am');
    expect(timeLabel('12:00')).toBe('12pm');
  });

  it('one reminder per lifting day in the next 7 days, legs-light note before hard days', () => {
    const r = reminderPlan([ps('2026-11-09'), ps('2026-11-11', 'lower'), ps('2026-11-20')], [hardTue], '17:00', '2026-11-09', '08:00');
    expect(r.map((x) => x.date)).toEqual(['2026-11-09', '2026-11-11']);
    expect(r[0]).toMatchObject({ id: 'lift-2026-11-09', hour: 17, minute: 0, title: 'Upper · 45 min today' });
    expect(r[0]!.body).toMatch(/Hard training tomorrow/);
    expect(r[1]!.body).not.toMatch(/Hard/);
  });

  it('skips today once the time has passed, and bad times', () => {
    expect(reminderPlan([ps('2026-11-09')], [], '07:00', '2026-11-09', '08:00')).toEqual([]);
    expect(reminderPlan([ps('2026-11-09')], [], 'nope', '2026-11-09', '08:00')).toEqual([]);
  });

  it('never two on one day', () => {
    expect(reminderPlan([ps('2026-11-10'), ps('2026-11-10', 'power')], [], '17:00', '2026-11-09', '08:00')).toHaveLength(1);
  });
});
