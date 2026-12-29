// Onboarding: resumable draft, age gate, one-time paywall hook, atomic finish.
import * as repo from '../../src/db/repos';
import { migrate } from '../../src/db/schema';
import { draftToResult } from '../../src/state/draftToProfile';
import { canContinue, INITIAL_DRAFT, parseDraft, preferredLayout, previousStep, progressFor, serializeDraft, STEPS, type Draft } from '../../src/state/onboardingDraft';
import { memoryDb } from '../db/sqljs';

const full: Draft = {
  ...INITIAL_DRAFT, sport: 'muay_thai', experience: 'intermediate', ageBand: '18_plus', liftingDaysPerWeek: 3, goal: 'strength',
  sportSessions: [{ id: 's1', weekday: 1, intensity: 'hard', timeOfDay: 'pm' }, { id: 's2', weekday: 1, intensity: 'technical', timeOfDay: 'am' }],
};

describe('draft persistence', () => {
  it('progress: rises every step, even, ends full', () => {
    const p = STEPS.map(progressFor);
    p.slice(1).forEach((v, i) => expect(v).toBeGreaterThan(p[i]!));
    expect(p[0]).toBeCloseTo(1 / 7);
    expect(p[p.length - 1]).toBe(1);
  });

  it('round-trips draft + step', () => {
    expect(parseDraft(serializeDraft({ draft: full, step: 'equipment' }))).toEqual({ draft: full, step: 'equipment' });
  });

  it('tolerates old/partial drafts and garbage', () => {
    expect(parseDraft(JSON.stringify({ v: 1, draft: { sport: 'bjj' }, step: 'nope' }))).toEqual({ draft: { ...INITIAL_DRAFT, sport: 'bjj' }, step: 'sport' });
    expect(parseDraft('{not json')).toBeNull();
    expect(parseDraft(JSON.stringify({ v: 2, draft: {} }))).toBeNull();
    expect(parseDraft(null)).toBeNull();
  });

  it('back from a resumed screen goes to the previous step', () => {
    expect(previousStep('goal')).toBe('experience');
    expect(previousStep('sport')).toBeNull();
    expect(previousStep('schedule')).toBe('sport');
    expect(previousStep('review')).toBe('days');
  });

  it('Camp 2.0: seven steps in the spec order; an old saved step resumes at the start with answers kept', () => {
    expect([...STEPS]).toEqual(['sport', 'schedule', 'experience', 'goal', 'equipment', 'days', 'review']);
    expect(parseDraft(JSON.stringify({ v: 1, draft: { sport: 'boxing' }, step: 'building' }))).toEqual({ draft: { ...INITIAL_DRAFT, sport: 'boxing' }, step: 'sport' });
  });

  it('preferred days become rest pins on the other days; too few or none → Camp picks', () => {
    expect(preferredLayout([0, 2, 4], 3)).toEqual({ 1: 'rest', 3: 'rest', 5: 'rest', 6: 'rest' });
    expect(preferredLayout([0, 2], 3)).toEqual({});
    expect(preferredLayout([], 2)).toEqual({});
    expect(draftToResult({ ...full, liftingDaysPerWeek: 2, preferredDays: [1, 3] }, '2026-11-09').profile.layout).toEqual({ 0: 'rest', 2: 'rest', 4: 'rest', 5: 'rest', 6: 'rest' });
    expect(draftToResult(full, '2026-11-09').profile.layout).toBeUndefined();
  });
});

describe('gates', () => {
  it('under 13 blocks; other ages continue', () => {
    expect(canContinue({ ...full, ageBand: 'under_13' }, 'experience')).toBe(false);
    expect(canContinue({ ...full, ageBand: null }, 'experience')).toBe(false);
    expect(canContinue(full, 'experience')).toBe(true);
    expect(canContinue({ ...full, sport: null }, 'sport')).toBe(false);
    expect(canContinue(INITIAL_DRAFT, 'schedule')).toBe(true); // schedule can be skipped
  });
});

describe('finish', () => {
  it('saves everything, clears the draft, queues the paywall exactly once', async () => {
    const db = await memoryDb();
    await migrate(db);
    await repo.kvSet(db, repo.ONBOARDING_DRAFT_KEY, serializeDraft({ draft: full, step: 'review' }));
    await repo.completeOnboarding(db, draftToResult(full, '2026-11-09'));
    expect((await repo.getProfile(db))?.goal).toBe('strength');
    expect(await repo.getSportSessions(db)).toHaveLength(2);
    expect(await repo.kvGet(db, repo.ONBOARDING_DRAFT_KEY)).toBeNull();
    expect(await repo.takePaywallHook(db)).toBe(true);
    expect(await repo.takePaywallHook(db)).toBe(false);
    // A second onboarding (e.g. after "start over") never re-queues it.
    await repo.completeOnboarding(db, draftToResult(full, '2026-11-09'));
    expect(await repo.takePaywallHook(db)).toBe(false);
  });

  it('is all-or-nothing', async () => {
    const db = await memoryDb();
    await migrate(db);
    const bad = draftToResult(full, '2026-11-09');
    await expect(repo.completeOnboarding(db, { ...bad, sport: [{ ...bad.sport[0], weekday: null as unknown as 1 }] })).rejects.toThrow();
    expect(await repo.getProfile(db)).toBeNull();
    expect(await repo.kvGet(db, repo.PAYWALL_HOOK_KEY)).toBeNull();
  });
});

describe('start date (final screen)', () => {
  it('today / tomorrow / next week; a stale past date falls back to today', () => {
    expect(draftToResult({ ...full, startDate: null }, '2026-11-09').profile.planStartDate).toBe('2026-11-09');
    expect(draftToResult({ ...full, startDate: '2026-11-10' }, '2026-11-09').profile.planStartDate).toBe('2026-11-10');
    expect(draftToResult({ ...full, startDate: '2026-11-16' }, '2026-11-09').profile.planStartDate).toBe('2026-11-16');
    expect(draftToResult({ ...full, startDate: '2026-11-02' }, '2026-11-09').profile.planStartDate).toBe('2026-11-09');
  });
});

describe('once-per-install markers', () => {
  it('first call wins; later calls (and other keys) are independent', async () => {
    const db = await memoryDb();
    await migrate(db);
    expect(await repo.markOnce(db, 'free_week_ended')).toBe(true);
    expect(await repo.markOnce(db, 'free_week_ended')).toBe(false);
    expect(await repo.markOnce(db, 'something_else')).toBe(true);
  });
});
