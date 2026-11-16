// B3: weekly recap — only stored reasons, max 3, no shaming, sport word for hard days.
import type { PlannedSession, Reason } from '../../src/engine/types';
import { say } from '../../src/engine/reasons';
import { buildRecap } from '../../src/state/recap';
import { SPORTS } from '../../src/ui/labels';
import { SESSION_WORD } from '../../src/ui/sportCopy';

const ps = (date: string, reasons: Reason[], origin?: 'custom') =>
  ({ id: date, date, kind: 'upper', phase: 'general', exercises: [], why: '', notes: [], reasons, warmup: { steps: [] }, minutes: 45, ...(origin ? { origin } : {}) }) as unknown as PlannedSession;
const moved: Reason = { code: 'heavy_before_hard', params: { what: 'Heavy legs', day: 'Monday', hours: 72, hard: 'sparring' } };
const tired: Reason = { code: 'low_readiness' };
const routine: Reason = { code: 'ex_tempo' };

const base = { sport: [{ id: 's', weekday: 3 as const, intensity: 'hard' as const, timeOfDay: 'pm' as const }], sessionWord: 'sparring' };

describe('weekly recap', () => {
  it('counts sessions and lists only real changes, from stored reasons', () => {
    const r = buildRecap({ ...base, lastWeek: [ps('2026-11-02', [moved, routine]), ps('2026-11-04', [tired]), ps('2026-11-06', [routine])], doneLastWeek: 2, thisWeek: [ps('2026-11-09', []), ps('2026-11-12', [])] });
    expect(r.headline).toBe('2 of 3 sessions done last week.');
    expect(r.changes).toEqual([say(moved), say(tired)]);
    expect(r.liftDays).toBe('Lifting: Mon, Thu');
    expect(r.hardDays).toBe('Hard sparring: Thu');
  });

  it('no shaming when nothing was done', () => {
    expect(buildRecap({ ...base, lastWeek: [ps('2026-11-02', [])], doneLastWeek: 0, thisWeek: [] }).headline).toBe('New week. Here’s the plan.');
  });

  it('at most 3 changes, one per kind; own workouts not counted as planned', () => {
    const codes: Reason[] = [moved, tired, { code: 'deload_early' }, { code: 'hard_training_soon' }];
    const r = buildRecap({ ...base, lastWeek: [ps('2026-11-02', codes), ps('2026-11-03', [moved]), ps('2026-11-05', [], 'custom')], doneLastWeek: 3, thisWeek: [] });
    expect(r.changes).toHaveLength(3);
    expect(r.headline).toBe('3 of 3 sessions done last week.');
    expect(r.liftDays).toBe('No lifting planned this week');
  });

  it.each(SPORTS.map((s) => s.value))('%s: hard-day line uses the sport word', (sport) => {
    const r = buildRecap({ ...base, sessionWord: SESSION_WORD[sport], lastWeek: [], doneLastWeek: 1, thisWeek: [] });
    expect(r.hardDays).toBe(`Hard ${SESSION_WORD[sport]}: Thu`);
    expect(`${r.headline} ${r.hardDays}`).not.toMatch(/\{|undefined/);
  });
});
