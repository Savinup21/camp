import type { PlannedSession, SessionKind, SportSession } from '../../src/engine';
import { describeWeekChange } from '../../src/state/weekChange';

const lift = (date: string, kind: SessionKind) => ({ id: `${date}-${kind}`, date, kind }) as PlannedSession;
const thu: SportSession = { id: 'thu', weekday: 3, intensity: 'hard', timeOfDay: 'pm' };
const tue: SportSession = { id: 'tue', weekday: 1, intensity: 'technical', timeOfDay: 'pm' };

describe('describeWeekChange', () => {
  it('brief example: move sparring, legs move', () => {
    const msg = describeWeekChange({ op: 'move', sportSessionId: 'thu', weekday: 4 }, [thu, tue],
      [lift('2026-11-11', 'lower'), lift('2026-11-13', 'upper')], [lift('2026-11-10', 'lower'), lift('2026-11-13', 'upper')], 'boxing');
    expect(msg).toBe('Moved Thursday sparring to Friday — legs moved to Tuesday.');
  });
  it('drop, add, kind swaps, nothing changed', () => {
    expect(describeWeekChange({ op: 'drop', sportSessionId: 'tue' }, [thu, tue], [lift('2026-11-10', 'upper')], [lift('2026-11-10', 'upper')], 'bjj'))
      .toBe('Dropped Tuesday training — your lifting stays the same.');
    expect(describeWeekChange({ op: 'add', weekday: 5, intensity: 'hard' }, [thu], [lift('2026-11-14', 'lower')], [lift('2026-11-14', 'lower_light')], 'bjj'))
      .toBe('Added hard rolling on Saturday — Saturday is light legs instead of legs.');
    expect(describeWeekChange({ op: 'add', weekday: 5 }, [], [lift('2026-11-14', 'lower')], [lift('2026-11-12', 'power'), lift('2026-11-15', 'upper')], 'boxing'))
      .toBe('Added training on Saturday — power added on Thursday, upper body added on Sunday, Saturday legs dropped.');
    expect(describeWeekChange({ op: 'replace_week' }, [], [], [], 'mma')).toBe('Training changed this week — your lifting stays the same.');
  });
});
