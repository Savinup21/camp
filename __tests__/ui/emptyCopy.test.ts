// Empty states (design polish Part 4): one coach-voice line per state, sport words only through tokens.
import type { Sport } from '../../src/engine';
import { EMPTY, eventWord, noFightLine } from '../../src/ui/emptyCopy';

const SPORTS: Sport[] = ['boxing', 'mma', 'bjj', 'muay_thai', 'wrestling', 'kickboxing', 'other'];

it('the fixed lines', () => {
  expect(EMPTY.noSessions).toEqual({ line: 'Your first session shows up here.', action: 'Go to Today' });
  expect(EMPTY.chart.line).toBe('Two sessions in and your chart starts.');
  expect(EMPTY.freeWeekDone).toEqual({ line: 'Weeks ahead are planned with Pro. This week stays free.', action: 'See Pro' });
  expect(EMPTY.syncError).toEqual({ line: 'Couldn’t back up — your data is safe on this phone.', action: 'Try again' });
});

it('no fight booked: the event word follows the sport', () => {
  expect(noFightLine('boxing')).toBe('No fight booked. Add a date and Camp builds toward it.');
  expect(noFightLine('bjj')).toBe('No competition booked. Add a date and Camp builds toward it.');
  expect(noFightLine('wrestling')).toBe('No match booked. Add a date and Camp builds toward it.');
  for (const s of SPORTS) expect(noFightLine(s)).toContain(`No ${eventWord(s)} booked.`);
});

it('no fixed line hard-codes a sport word', () => {
  const all = [EMPTY.noSessions.line, EMPTY.chart.line, EMPTY.freeWeekDone.line, EMPTY.syncError.line].join(' ');
  expect(all).not.toMatch(/sparring|fighter|\bring\b|boxing|bjj|jiu|muay|wrestl|kickbox/i);
});
