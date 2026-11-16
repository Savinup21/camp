// ============================================================================================
//  PRODUCT THESIS GUARD — the athlete's prior lifting schedule is DIAGNOSTIC, NEVER BINDING.
//  It feeds the shadow comparison only. It must never reach, steer or constrain the planner.
//  If a test in this file fails, someone has wired prior_lifting_days into planning. Don't
//  "fix" the test — take the wiring back out. (Shadow brief §0 rule 1, §4.3.)
// ============================================================================================
import { generatePlan, generateWeek, type PlanInput, type PriorLiftingDay, type Profile } from '../../src/engine';
import * as repo from '../../src/db/repos';
import { migrate } from '../../src/db/schema';
import { draftToResult } from '../../src/state/draftToProfile';
import { INITIAL_DRAFT, type Draft } from '../../src/state/onboardingDraft';
import { futurePlan, planWeek, type PlanData } from '../../src/state/planCore';
import { BOXER, BOXER_SPORT, MMA_SPORT, WEEK_START } from '../engine/fixtures';
import { memoryDb } from '../db/sqljs';

// Compile-time: the planner's inputs have no field for it. Adding one fails the type check.
type HasKey<T, K extends string> = K extends keyof T ? true : false;
const noPriorOnProfile: HasKey<Profile, 'priorLiftingDays'> = false;
const noPriorOnStored: HasKey<repo.StoredProfile, 'priorLiftingDays'> = false;
const noPriorOnPlanInput: HasKey<PlanInput, 'priorLiftingDays'> = false;
const noPriorOnPlanData: HasKey<PlanData, 'priorLiftingDays'> = false;

const PRIOR: PriorLiftingDay[] = [
  { day: 0, type: 'legs', heavy: true }, { day: 1, type: 'legs', heavy: true }, { day: 2, type: 'full', heavy: false }, { day: 3, type: 'legs', heavy: true }, { day: 5, type: 'legs', heavy: true },
];

const bytes = (x: unknown) => JSON.stringify(x);

describe('PRODUCT THESIS: prior lifting never touches the plan', () => {
  it('no planner input type can even carry it', () => {
    expect([noPriorOnProfile, noPriorOnStored, noPriorOnPlanInput, noPriorOnPlanData]).toEqual([false, false, false, false]);
  });

  it('onboarding → plan is byte-identical with and without a prior schedule', () => {
    const draft: Draft = { ...INITIAL_DRAFT, sport: 'mma', sportSessions: MMA_SPORT, experience: 'intermediate', ageBand: '18_plus', equipment: ['barbell', 'dumbbells', 'bodyweight'], liftingDaysPerWeek: 3 };
    const without = draftToResult({ ...draft, priorLifting: null }, WEEK_START);
    const withPrior = draftToResult({ ...draft, priorLifting: PRIOR }, WEEK_START);
    expect(withPrior.priorLifting).toEqual(PRIOR);
    expect(without.priorLifting).toBeNull();
    withPrior.profile.id = without.profile.id; // ids are random; everything else must match exactly
    expect(bytes(withPrior.profile)).toBe(bytes(without.profile));
    const week = (r: typeof without) => generateWeek({ profile: r.profile, sportSessions: r.sport, logs: [], weekStart: WEEK_START, planStartDate: WEEK_START });
    expect(bytes(week(withPrior))).toBe(bytes(week(without)));
  });

  it('saved → loaded → planned is byte-identical with the column set and unset', async () => {
    const load = async (prior: PriorLiftingDay[] | null) => {
      const db = await memoryDb();
      await migrate(db);
      await repo.completeOnboarding(db, { profile: { ...BOXER, planStartDate: WEEK_START }, sport: BOXER_SPORT, priorLifting: prior });
      const data: PlanData = {
        profile: await repo.getProfile(db), sport: BOXER_SPORT, camp: null, overrides: [], logs: [], checkIns: [], forceOriginal: [],
      };
      return { week: planWeek(data, WEEK_START), future: futurePlan(data, WEEK_START), profile: data.profile };
    };
    const a = await load(null);
    const b = await load(PRIOR);
    expect(bytes(b.profile)).toBe(bytes(a.profile));
    expect(bytes(b.week)).toBe(bytes(a.week));
    expect(bytes(b.future)).toBe(bytes(a.future));
  });

  it('even if it leaked onto the profile object, generatePlan ignores it', () => {
    const input = (profile: Profile): PlanInput => ({
      profile, recurringSchedule: MMA_SPORT, weekOverrides: [], logs: [], sessions: [], checkIns: [], fromDate: WEEK_START, horizonDays: 27, planStartDate: WEEK_START,
    });
    const leaked = { ...BOXER, priorLiftingDays: PRIOR } as Profile;
    expect(bytes(generatePlan(input(leaked)))).toBe(bytes(generatePlan(input(BOXER))));
  });
});
