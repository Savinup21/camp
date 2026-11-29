// Every week favourites through the check-in step: a favourite the day's adjustment drops is named, with why.
import { getExercise, type CheckIn } from '../../src/engine';
import { planWeek, type PlanData } from '../../src/state/planCore';
import { BOXER, BOXER_SPORT, WEEK_START } from '../engine/fixtures';

const base: PlanData = {
  profile: { ...BOXER, planStartDate: WEEK_START }, sport: BOXER_SPORT, camp: null, overrides: [], logs: [], checkIns: [], forceOriginal: [],
};
const strength = planWeek(base, WEEK_START)!.sessions.find((s) => s.kind === 'full_body')!;
const fav = strength.exercises[0].exerciseId;
const red: CheckIn = { id: 'c', date: strength.date, hardSportLast24h: true, soreness: 5, energy: 3, pain: null };

describe('favourites and the day’s check-in', () => {
  it('a red-day recovery names the favourite it dropped', () => {
    const data: PlanData = { ...base, profile: { ...base.profile!, favourites: [fav] }, checkIns: [red] };
    const s = planWeek(data, WEEK_START)!.sessions.find((x) => x.id === strength.id)!;
    expect(s.kind).toBe('recovery');
    expect(s.notes).toContain(`${getExercise(fav).name} skipped: recovery day.`);
  });

  it('no favourites → no note', () => {
    const s = planWeek({ ...base, checkIns: [red] }, WEEK_START)!.sessions.find((x) => x.id === strength.id)!;
    expect(s.notes.some((n) => n.includes('skipped:'))).toBe(false);
  });
});
