// B5: user-facing lines that name the hard session use sport tokens — every sport renders cleanly.
import type { Sport } from '../../src/engine/types';
import { SPORTS } from '../../src/ui/labels';
import { paywallHeadline, recentQuestion, SESSION_WORD, soonQuestion, soonSummary, welcomePromise } from '../../src/ui/sportCopy';
import { APP_PROMISE } from '../../src/config';

const all: (Sport | null)[] = [...SPORTS.map((s) => s.value), null];
const clean = (s: string) => {
  expect(s).not.toMatch(/\{|\}|undefined|null|\bring\b/);
  expect(s.trim()).toBe(s);
};

describe('sport-token copy', () => {
  it('a word for every sport', () => SPORTS.forEach((s) => expect(SESSION_WORD[s.value]).toBeTruthy()));

  it.each(all)('%s: welcome, paywall and check-in lines are complete', (sport) => {
    [welcomePromise(sport), paywallHeadline(sport), recentQuestion(sport), soonQuestion(sport), soonSummary(sport)].forEach(clean);
  });

  it('reads naturally', () => {
    expect(welcomePromise('boxing')).toBe('Plans your lifting around your sparring.');
    expect(paywallHeadline('bjj')).toBe('Lifting that plans around your rolling.');
    expect(soonQuestion('wrestling')).toBe('Hard wrestling later today or tomorrow?');
    expect(welcomePromise()).toBe('Plans your lifting around your fight training.');
  });

  it('the app promise no longer hard-codes a sport word', () => clean(APP_PROMISE));
});
