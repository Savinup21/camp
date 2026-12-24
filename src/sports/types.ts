// Sport config types (all-sports brief, Part 1). One config per sport drives every sport-facing word, colour and
// engine input. Pure data: no React, no I/O — the engine, the UI and app.config.ts all import it.
import type { SFSymbol } from 'expo-symbols';
import type { CardioType } from '../nutrition/goals';
import type { FatigueGroup, Intensity } from '../engine/types';

export type SportFamily = 'combat' | 'team' | 'individual';
/** fight_camp: a date-driven build to one event. season: pre / in / post season around weekly games (Part 4). */
export type Periodization = 'fight_camp' | 'season';
/**
 * What an event is stored as (camps.event_type). Ids are stable and never renamed; labels come from each config.
 * Add an id here when a new sport needs one.
 */
export type EventTypeId = 'fight' | 'tournament' | 'match' | 'competition' | 'game' | 'meet' | 'race';

export interface SportVocab {
  /** Their everyday training session: "sparring", "rolling", "practice". Lower case; {Session} capitalises it. */
  session: string;
  /** What a hard session is called: "sparring", "hard rolling", "a hard practice". */
  hard: string;
  /** What they build toward: "fight", "tournament", "game", "meet". */
  event: string;
  /** Tab / section name for the build: "Camp" (fight_camp) or "Season" (season). */
  block: string;
  /** How each intensity is named in this sport, with a one-line example for the schedule editor. */
  intensity: Record<Intensity, { label: string; example: string }>;
  /** Event types offered when adding a date, first = default. */
  eventTypes: { id: EventTypeId; label: string }[];
}

export interface SportCopy {
  welcome?: string;
  paywallHeadline?: string;
  campPitch?: string;
  recapTagline?: string;
  empty?: Record<string, string>;
}

export interface SportConfig<Id extends string = string> {
  /** Stable; stored in profile.sport; never renamed. */
  id: Id;
  displayName: string;
  family: SportFamily;
  periodization: Periodization;
  /** false = draft: TestFlight only; the production build guard fails if a draft is in PRODUCTION_SPORTS. */
  reviewed: boolean;
  /** SF Symbol for the sport (Settings row, reminders preview, log). */
  icon: SFSymbol;
  vocab: SportVocab;
  theme: { accent: string; accentText?: string; illustrationId: string };
  /** Body parts the sport needs fresh — the engine protects these around hard sessions (spec 2026-11-16 §3.2). */
  emphasis: FatigueGroup[];
  /** One line under the sport choice in onboarding. */
  echo: string;
  /** The cardio type logged training of this sport counts as (fuel budget). null = no sport-specific type yet. */
  cardioType: CardioType | null;
  copy: SportCopy;
  seasonDefaults?: { preSeasonWeeks: number; postSeasonWeeks: number; inSeasonVolumeFactor: number };
}

/** Typed helper: keeps the literal id so the registry can derive the Sport union from its configs. */
export function defineSport<const Id extends string>(c: SportConfig<Id>): SportConfig<Id> {
  return c;
}
