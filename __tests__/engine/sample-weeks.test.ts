// Determinism + printed sample weeks for coach review.
// Run: npm run sample   (output also saved to __tests__/engine/__output__/sample-weeks.txt)
import * as fs from 'fs';
import * as path from 'path';
import { addDays, formatWeek, generateWeek, type WeekInput } from '../../src/engine';
import { BOXER, BOXER_SPORT, camp, MMA, MMA_SPORT, profile, sport, WEEK_START, WRESTLER, WRESTLER_SPORT } from './fixtures';

const ATHLETES: Array<{ title: string; input: WeekInput }> = [
  {
    title: 'Boxer · intermediate · 18+ · full gym · 2×60 min · no camp',
    input: { profile: BOXER, sportSessions: BOXER_SPORT, logs: [], weekStart: WEEK_START, planStartDate: '2026-10-12' },
  },
  {
    title: 'Wrestler · experienced · 16–17 · full gym · asked 3×45 min · 5 hard days',
    input: { profile: WRESTLER, sportSessions: WRESTLER_SPORT, logs: [], weekStart: WEEK_START, planStartDate: '2026-10-12' },
  },
  {
    title: 'MMA · intermediate · 18+ · home gym · 3×45 min · fight in 5 weeks (max strength)',
    input: { profile: MMA, sportSessions: MMA_SPORT, camp: camp(addDays(WEEK_START, 33)), logs: [], weekStart: WEEK_START },
  },
  {
    title: 'Muay Thai · size goal · upper/lower · 4×45 min · trains Mon/Tue/Thu/Sat (intensity decided daily)',
    input: {
      profile: profile({ id: 't1', sport: 'muay_thai', goal: 'size', split: 'upper_lower', liftingDaysPerWeek: 4, sessionMinutes: 45 }),
      sportSessions: sport([[0, 'varies'], [1, 'varies'], [3, 'varies'], [5, 'varies']]),
      logs: [], weekStart: WEEK_START,
    },
  },
  {
    title: 'DRAFT basketball · in-season · 18+ · full gym · asked 4×60 min · practice Mon/Tue/Thu, game Sat',
    input: {
      profile: profile({ id: 'b1', sport: 'basketball', liftingDaysPerWeek: 4, sessionMinutes: 60 }),
      sportSessions: sport([[0, 'moderate'], [1, 'moderate'], [2, 'technical'], [3, 'moderate'], [5, 'hard']]),
      season: { id: 's1', startDate: '2026-10-31', endDate: '2027-02-27', createdAt: '2026-10-01', active: true },
      logs: [], weekStart: WEEK_START, planStartDate: '2026-10-12',
    },
  },
];

describe('determinism', () => {
  it.each(ATHLETES)('$title → identical output on repeat runs', ({ input }) => {
    const a = generateWeek(input);
    const b = generateWeek(JSON.parse(JSON.stringify(input)) as WeekInput);
    expect(b).toEqual(a);
    expect(a).toMatchSnapshot();
  });
});

describe('sample weeks for coach review', () => {
  it('prints three fixture athletes', () => {
    const text = ATHLETES.map(({ title, input }) =>
      formatWeek(title, generateWeek(input), input.profile, input.sportSessions, input.weekStart)).join('\n\n');
    const dir = path.join(__dirname, '__output__');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'sample-weeks.txt'), `${text}\n`);
    process.stdout.write(`\n${text}\n\n`);
    expect(text).toMatchSnapshot();
  });
});

describe('sample week: Hard', () => {
  it('boxer on Hard (prints for coach review)', () => {
    const prof = { ...BOXER, intensity: 'hard' as const };
    const week = generateWeek({ profile: prof, sportSessions: BOXER_SPORT, logs: [], weekStart: WEEK_START, planStartDate: '2026-10-12' });
    const text = formatWeek('Boxer · Hard · intermediate · 18+ · full gym · 2×60 min · no camp', week, prof, BOXER_SPORT, WEEK_START);
    expect(text).toMatchSnapshot();
  });
});
