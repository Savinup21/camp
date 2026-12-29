// The sport registry (all-sports brief, Part 1): the single source of truth for everything sport-facing.
// Adding a sport = adding a config file and listing it here. No engine change.
import { bjj } from './bjj';
import { australian_football } from './australian_football';
import { badminton } from './badminton';
import { baseball } from './baseball';
import { basketball } from './basketball';
import { climbing } from './climbing';
import { cricket } from './cricket';
import { cycling } from './cycling';
import { field_hockey } from './field_hockey';
import { football } from './football';
import { golf } from './golf';
import { gymnastics } from './gymnastics';
import { handball } from './handball';
import { ice_hockey } from './ice_hockey';
import { judo } from './judo';
import { karate } from './karate';
import { lacrosse } from './lacrosse';
import { netball } from './netball';
import { rowing } from './rowing';
import { rugby } from './rugby';
import { running } from './running';
import { skiing } from './skiing';
import { soccer } from './soccer';
import { softball } from './softball';
import { squash } from './squash';
import { swimming } from './swimming';
import { taekwondo } from './taekwondo';
import { tennis } from './tennis';
import { track_field } from './track_field';
import { triathlon } from './triathlon';
import { ultimate } from './ultimate';
import { volleyball } from './volleyball';
import { water_polo } from './water_polo';
import { boxing } from './boxing';
import { kickboxing } from './kickboxing';
import { mma } from './mma';
import { muay_thai } from './muay_thai';
import { other } from './other';
import { IS_PRODUCTION_BUILD, PRODUCTION_SPORTS } from './production';
import { wrestling } from './wrestling';
import type { EventTypeId, SportConfig, SportFamily } from './types';

/** Every config, drafts included. Order = picker order within a family. `other` stays last. */
export const SPORT_CONFIGS = [
  // combat
  boxing, mma, bjj, muay_thai, wrestling, kickboxing, judo, karate, taekwondo,
  // team (season)
  basketball, football, soccer, baseball, softball, volleyball, ice_hockey, lacrosse, rugby, field_hockey, handball, water_polo, cricket, netball, australian_football, ultimate,
  // individual
  tennis, badminton, squash, track_field, swimming, golf, gymnastics, climbing, skiing, running, cycling, rowing, triathlon,
  other,
] as const;

/** A sport id — the type stored in profile.sport. */
export type SportId = (typeof SPORT_CONFIGS)[number]['id'];

export const SPORT_IDS: readonly SportId[] = SPORT_CONFIGS.map((c) => c.id);
export const FALLBACK_SPORT: SportId = 'other';

const BY_ID = new Map<string, SportConfig<SportId>>(SPORT_CONFIGS.map((c) => [c.id, c]));

export const isSportId = (v: unknown): v is SportId => typeof v === 'string' && BY_ID.has(v);

/** The config for an id. Unknown, null or missing ids fall back to the neutral `other` config. */
export function getSport(id: string | null | undefined): SportConfig<SportId> {
  return (id ? BY_ID.get(id) : undefined) ?? (BY_ID.get(FALLBACK_SPORT) as SportConfig<SportId>);
}

/**
 * Sports a user can pick. production: true → only PRODUCTION_SPORTS. Default follows the build.
 * Camp 2.0 §12: TestFlight and dev list the combat sports (and Other) only — team and individual sports, and with
 * them season mode, are deferred. Their configs stay in the registry (existing athletes keep working);
 * `deferred: true` lists them too (tests, tooling).
 */
export function listSports(opts: { production?: boolean; deferred?: boolean } = {}): SportConfig<SportId>[] {
  const production = opts.production ?? IS_PRODUCTION_BUILD;
  if (production) return SPORT_CONFIGS.filter((c) => PRODUCTION_SPORTS.includes(c.id));
  return SPORT_CONFIGS.filter((c) => opts.deferred || c.family === 'combat' || c.id === FALLBACK_SPORT);
}

/** Picker groups: Combat, Team, Individual, with `other` alone at the end. Empty groups are dropped. */
export const FAMILY_LABEL: Record<SportFamily, string> = { combat: 'Combat', team: 'Team', individual: 'Individual' };
export function groupedSports(opts: { production?: boolean; deferred?: boolean } = {}): { family: SportFamily | 'other'; label: string; sports: SportConfig<SportId>[] }[] {
  const all = listSports(opts);
  const fams: SportFamily[] = ['combat', 'team', 'individual'];
  const groups = fams.map((f) => ({ family: f as SportFamily | 'other', label: FAMILY_LABEL[f], sports: all.filter((c) => c.family === f && c.id !== FALLBACK_SPORT) }));
  const fallback = all.filter((c) => c.id === FALLBACK_SPORT);
  return [...groups, { family: 'other' as const, label: 'Other', sports: fallback }].filter((g) => g.sports.length > 0);
}

/** Build a Record<SportId, T> from the configs (keeps old lookups like SESSION_WORD in step with the registry). */
export function bySport<T>(f: (c: SportConfig<SportId>) => T): Record<SportId, T> {
  return Object.fromEntries(SPORT_CONFIGS.map((c) => [c.id, f(c)])) as Record<SportId, T>;
}

/** Fallback labels for every event type id (a config's own label wins). */
export const EVENT_TYPE_LABEL: Record<EventTypeId, string> = {
  fight: 'Fight', tournament: 'Tournament', match: 'Match', competition: 'Competition', game: 'Game', meet: 'Meet', race: 'Race',
};

/** The label for a stored event type in this sport ("Fight", "Game"). */
export function eventLabel(sport: string | null | undefined, id: EventTypeId): string {
  return getSport(sport).vocab.eventTypes.find((e) => e.id === id)?.label ?? EVENT_TYPE_LABEL[id] ?? id;
}

/** Event types offered when adding a date. A stored id the sport doesn't list (after a sport change) is kept, shown last. */
export function eventTypeOptions(sport: string | null | undefined, keep?: EventTypeId): { value: EventTypeId; label: string }[] {
  const own = getSport(sport).vocab.eventTypes.map((e) => ({ value: e.id, label: e.label }));
  return keep && !own.some((o) => o.value === keep) ? [...own, { value: keep, label: eventLabel(sport, keep) }] : own;
}

export type { EventTypeId, Periodization, SportConfig, SportFamily, SportVocab } from './types';

/** Picker search: case- and accent-insensitive match on the sport's name or id. Empty query → every group. */
export function searchSports(
  groups: ReturnType<typeof groupedSports>, query: string,
): ReturnType<typeof groupedSports> {
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[_-]/g, ' ').trim();
  const q = norm(query);
  if (!q) return groups;
  return groups
    .map((g) => ({ ...g, sports: g.sports.filter((c) => norm(c.displayName).includes(q) || norm(c.id).includes(q)) }))
    .filter((g) => g.sports.length > 0);
}
