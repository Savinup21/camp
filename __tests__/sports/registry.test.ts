// All-sports brief Part 1: the sport registry is the single source of truth, and every sport-facing string renders
// with no leftover {token} for EVERY config, drafts included.
import { MSG, PHASE_LABEL, PHASE_PURPOSE, phaseLabel, phasePurpose } from '../../src/engine/copy';
import { REASON_CODES, REASONS } from '../../src/engine/reasons';
import type { Phase, ReasonParams } from '../../src/engine/types';
import {
  eventLabel, eventTypeOptions, FALLBACK_SPORT, getSport, groupedSports, isSportId, listSports, SPORT_CONFIGS, SPORT_IDS,
} from '../../src/sports';
import { productionSportErrors } from '../../src/sports/guard';
import { PRODUCTION_SPORTS } from '../../src/sports/production';
import { DEFAULT_VOCAB, fill, hasToken, planVocab, sportFill, vocabFor } from '../../src/sports/tokens';
import { noFightLine } from '../../src/ui/emptyCopy';
import { hardHint } from '../../src/ui/sportCopy';
import { campPitch, paywallHeadline, paywallSubline, welcomePromise } from '../../src/ui/sportCopy';
import { campLine } from '../../src/ui/campCopy';
import { insightFor, painsFor, sportEcho } from '../../src/state/onboardingCopy';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const bridge = require('../../scripts/sportGuard') as { productionSportErrors: () => string[] };

const HEX = /^#[0-9A-Fa-f]{6}$/;
const PHASES = Object.keys(PHASE_LABEL) as Phase[];
/** Combat words that must never reach a non-combat sport's copy. */
const COMBAT = /\b(fight|fighter|sparring|rolling|ring|bout|corner|weigh-in)\b/i;

/** Params a reason could carry, with this sport's words. */
const paramsFor = (id: string): ReasonParams => ({
  ...vocabFor(id), what: 'heavy legs', day: 'Monday', next: 'Thursday', hours: 20, label: 'Upper day', for: 'training',
  count: 5, region: 'knee', name: 'Back squat', date: '2026-01-05', why: 'not enough room', text: PHASE_PURPOSE.max_strength,
});

describe('registry', () => {
  it('every config is complete, ids are unique and stable, colours are valid hex', () => {
    expect(new Set(SPORT_IDS).size).toBe(SPORT_IDS.length);
    for (const c of SPORT_CONFIGS) {
      expect(c.id).toMatch(/^[a-z_]+$/);
      expect(c.displayName).toBeTruthy();
      expect(['combat', 'team', 'individual']).toContain(c.family);
      expect(['fight_camp', 'season']).toContain(c.periodization);
      expect(c.theme.accent).toMatch(HEX);
      if (c.theme.accentText) expect(c.theme.accentText).toMatch(HEX);
      expect(c.theme.illustrationId).toBeTruthy();
      expect(c.icon).toMatch(/^figure\./);
      expect(c.emphasis.length).toBeGreaterThan(0);
      expect(c.echo).toBeTruthy();
      for (const k of ['session', 'hard', 'event', 'block'] as const) expect(c.vocab[k]).toBeTruthy();
      for (const i of ['technical', 'moderate', 'hard', 'varies'] as const) {
        expect(c.vocab.intensity[i].label).toBeTruthy();
        expect(c.vocab.intensity[i].example).toMatch(/\.$/);
      }
      expect(c.vocab.eventTypes.length).toBeGreaterThan(0);
      if (c.periodization === 'season') expect(c.seasonDefaults).toBeDefined();
    }
  });

  it('getSport falls back to the neutral config for unknown, null and missing ids', () => {
    expect(getSport('boxing').id).toBe('boxing');
    expect(getSport('curling').id).toBe(FALLBACK_SPORT);
    expect(getSport(null).id).toBe(FALLBACK_SPORT);
    expect(getSport(undefined).id).toBe(FALLBACK_SPORT);
    expect(isSportId('mma')).toBe(true);
    expect(isSportId('curling')).toBe(false);
  });

  it('combat is one family among several, not the default', () => {
    expect(getSport(FALLBACK_SPORT).family).not.toBe('combat');
    expect(COMBAT.test(Object.values(vocabFor(null)).join(' '))).toBe(false);
  });

  it('production lists only PRODUCTION_SPORTS; TestFlight lists combat + Other (Camp 2.0 §12); deferred lists all', () => {
    expect(listSports({ production: true }).map((c) => c.id)).toEqual(SPORT_IDS.filter((id) => PRODUCTION_SPORTS.includes(id)));
    const tf = listSports({ production: false });
    expect(tf.every((c) => c.family === 'combat' || c.id === FALLBACK_SPORT)).toBe(true);
    expect(tf.some((c) => c.periodization === 'season')).toBe(false);
    expect(listSports({ production: false, deferred: true }).map((c) => c.id)).toEqual([...SPORT_IDS]);
  });

  it('picker groups by family with Other sport last', () => {
    const g = groupedSports({ production: false, deferred: true });
    expect(g[g.length - 1]).toMatchObject({ family: 'other', sports: [expect.objectContaining({ id: 'other' })] });
    expect(g.every((x) => x.sports.length > 0)).toBe(true);
    expect(g.flatMap((x) => x.sports).length).toBe(SPORT_CONFIGS.length);
  });

  it('event labels: the sport’s own label, a fallback for other ids, and a kept stored id after a sport change', () => {
    expect(eventLabel('bjj', 'competition')).toBe('Competition');
    expect(eventLabel('boxing', 'game')).toBe('Game');
    expect(eventTypeOptions('boxing').map((o) => o.value)).toEqual(['fight', 'tournament', 'match']);
    expect(eventTypeOptions('boxing', 'race').map((o) => o.value)).toEqual(['fight', 'tournament', 'match', 'race']);
    expect(eventTypeOptions('boxing', 'fight').length).toBe(3);
  });
});

describe('production guard (rule 11)', () => {
  it('the shipped list passes', () => {
    expect(productionSportErrors()).toEqual([]);
    expect(bridge.productionSportErrors()).toEqual([]);
  });
  it('fails on a draft config and on an unknown id', () => {
    const drafts = (id: string) => (id === 'draft_sport' ? { reviewed: false } : id === 'boxing' ? { reviewed: true } : undefined);
    expect(productionSportErrors(['boxing', 'draft_sport'], drafts)).toEqual([expect.stringContaining('"draft_sport" is in PRODUCTION_SPORTS but its config is a draft')]);
    expect(productionSportErrors(['curling'])).toEqual([expect.stringContaining('"curling", which has no sport config')]);
  });
});

describe('tokens', () => {
  it('fills lower and capitalised forms; missing words fall back to generic ones', () => {
    expect(fill('{Session} then {session}; {Event} / {event}; {Block} / {block}; {Hard}', vocabFor('bjj'))).toBe('Rolling then rolling; Competition / competition; Camp / camp; Hard rolling');
    expect(fill('{Event}’s close', {})).toBe('Event’s close');
    expect(fill('{nope}', DEFAULT_VOCAB)).toBe('{nope}');
    expect(hasToken('{nope}')).toBe(true);
  });
  it('paywall subline names the sport and the real event date', () => {
    const d = (iso: string) => `[${iso}]`;
    expect(paywallSubline('wrestling', { eventDate: '2027-03-14', eventType: 'tournament' }, '2027-01-01', d))
      .toBe('Week 1 is on us. Pro builds every week from here to your tournament on [2027-03-14], around your wrestling and your check-ins.');
    expect(paywallSubline('boxing', { eventDate: '2026-01-01', eventType: 'fight' }, '2027-01-01', d))
      .toBe('Week 1 is on us. Pro builds every week after it around your sparring, your check-ins and your fight.');
    expect(paywallSubline(null, null, '2027-01-01', d)).toBe('Week 1 is on us. Pro builds every week after it around your training, your check-ins and your event.');
  });
  it('plural events', () => {
    expect(fill('{Events} or hard {session} coming up?', vocabFor('wrestling'))).toBe('Matches or hard wrestling coming up?');
    expect(fill('{events}', vocabFor('boxing'))).toBe('fights');
    expect(campPitch('bjj')).toBe('Competitions or hard rolling coming up? Camp plans your lifting around them.');
    expect(campPitch(null)).toBe('Events or hard training coming up? Camp plans your lifting around them.');
    expect(welcomePromise('other')).toBe('Plans your lifting around practice and games.');
  });
  it('a camp’s event type becomes the event word', () => {
    expect(planVocab('boxing', { eventType: 'tournament' }).event).toBe('tournament');
    expect(planVocab('boxing', null).event).toBe('fight');
    expect(sportFill('{Event} week', 'wrestling', 'Meet')).toBe('Meet week');
  });
});

describe.each(SPORT_CONFIGS.map((c) => c.id))('%s: every sport-facing string renders with no leftover token', (id) => {
  const v = vocabFor(id);
  const isCombat = getSport(id).family === 'combat';
  const check = (s: string) => {
    expect(hasToken(s) ? s : 'ok').toBe('ok');
    expect(s).not.toMatch(/undefined|null|NaN/);
    if (!isCombat) expect(s).not.toMatch(COMBAT);
  };

  it('every reason code', () => {
    // legacy_text echoes an old stored sentence verbatim, so it gets a plain sentence, not a template.
    for (const code of REASON_CODES) check(REASONS[code](code === 'legacy_text' ? { ...paramsFor(id), text: 'Old note.' } : paramsFor(id)));
  });
  it('phase labels, phase purposes and engine messages', () => {
    for (const p of PHASES) { check(phaseLabel(p, v)); check(phasePurpose(p, v)); }
    for (const m of Object.values(MSG)) check(fill(typeof m === 'function' ? m(14) : m, v));
  });
  it('screens: welcome, paywall, empty state, schedule hint, camp line, onboarding', () => {
    [welcomePromise(id), paywallHeadline(id), campPitch(id), noFightLine(id), hardHint(id), sportEcho(id) ?? '',
      campLine('2026-03-01', '2026-01-05', id), campLine('2026-06-01', '2026-01-05', id),
      ...painsFor(id).map((p) => p.label), insightFor({ sport: id, sportSessions: [], pains: [] }).body].forEach(check);
  });
  it('copy overrides', () => {
    const c = getSport(id).copy;
    [c.welcome, c.paywallHeadline, c.campPitch, c.recapTagline, ...Object.values(c.empty ?? {})].filter((s): s is string => !!s).forEach((s) => check(fill(s, v)));
  });
});

it('the generic (no sport yet) copy names no combat sport', () => {
  [welcomePromise(null), noFightLine(null), ...painsFor(null).map((p) => p.label), insightFor({ sport: null, sportSessions: [], pains: [] }).body]
    .forEach((s) => { expect(hasToken(s)).toBe(false); expect(s).not.toMatch(COMBAT); });
});

describe('Part 4 sports', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { groupedSports: grouped, searchSports } = require('../../src/sports') as typeof import('../../src/sports');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { seasonLine, shortIso } = require('../../src/ui/campCopy') as typeof import('../../src/ui/campCopy');
  it('every new sport is a draft, so TestFlight only (rule 11)', () => {
    const prod = new Set(listSports({ production: true }).map((c) => c.id));
    for (const c of SPORT_CONFIGS) if (!c.reviewed) expect(prod.has(c.id)).toBe(false);
    expect(SPORT_CONFIGS.filter((c) => !c.reviewed).length).toBeGreaterThanOrEqual(30);
  });
  it('season sports name their block "Season"; date-driven sports "Camp"', () => {
    for (const c of SPORT_CONFIGS) expect(c.vocab.block).toBe(c.periodization === 'season' ? 'Season' : 'Camp');
  });
  it('search matches names and ids, case- and accent-insensitive; no match → empty', () => {
    const all = grouped({ production: false, deferred: true });
    const ids = (q: string) => searchSports(all, q).flatMap((g) => g.sports.map((s) => s.id));
    expect(ids('hock')).toEqual(['ice_hockey', 'field_hockey']);
    expect(ids('JIU')).toEqual(['bjj']);
    expect(ids('track field')).toEqual(['track_field']);
    expect(ids('curling')).toEqual([]);
    expect(searchSports(all, '  ')).toBe(all);
  });
  it('season summary line', () => {
    expect(shortIso('2027-03-02')).toBe('Mar 2');
    expect(seasonLine('2027-01-09', '2027-03-27', '2026-10-01', 'basketball')).toBe('11-week season. Pre-season starts Nov 28: power first, then fresh legs for games.');
    expect(seasonLine('2027-01-09', '2027-03-27', '2026-12-21', 'soccer')).toBe('11-week season. Pre-season now: power first, then fresh legs for matches.');
    expect(seasonLine('2027-01-09', '2027-03-27', '2027-02-01', 'basketball')).toBe('In season now: fewer sets, and fresh legs for games.');
    expect(seasonLine('2027-01-09', '2027-03-27', '2027-04-01', 'basketball')).toBe('Post-season: lighter lifting while you recover.');
    expect(seasonLine('2027-01-09', '2027-03-27', '2027-06-01', 'basketball')).toBe('This season is over. Add next season’s dates when you have them.');
  });
});
