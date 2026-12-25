// Deep clean (2026-12-25): non-combat sports never see combat words in onboarding, welcome or paywall copy.
import { getSport, SPORT_IDS } from '../../src/sports';
import { sportFill } from '../../src/sports/tokens';
import { insightFor, painsFor } from '../../src/state/onboardingCopy';
import { hardHint, paywallHeadline, recentQuestion, soonQuestion, welcomePromise } from '../../src/ui/sportCopy';

// 'rounds' left out: tennis / golf tournaments have rounds too.
const COMBAT = /spar|fight|\bbout|weigh|jab|corner/i;
const LINES = ['{Session}', 'Either way, Camp keeps heavy work away from your hard {session} days.',
  'A sample week: heavy legs on Wednesday, away from hard {session} on Tuesday and Saturday; Friday stays light.',
  'Lifting that plans around your {session}.', '{Block} coming up?', '{Event} coming up?'];

describe('no combat words for non-combat sports', () => {
  const sports = SPORT_IDS.filter((s) => getSport(s).family !== 'combat');
  it('covers the non-combat sports', () => { expect(sports.length).toBeGreaterThan(10); });
  it.each(sports)('%s', (sport) => {
    const insights = [[], [{ id: 'a', weekday: 1, intensity: 'hard', timeOfDay: 'pm' }]].map((ss) => {
      const i = insightFor({ sportSessions: ss as never, pains: [], sport });
      return `${i.title} ${i.body}`;
    });
    const lines = [
      welcomePromise(sport), paywallHeadline(sport), recentQuestion(sport), soonQuestion(sport), hardHint(sport),
      ...LINES.map((l) => sportFill(l, sport)), ...painsFor(sport).map((p) => p.label), ...insights,
    ];
    for (const l of lines) expect(l).not.toMatch(COMBAT);
  });
});
