// Settings → Sport (all-sports brief Part 2): what to tell the athlete before switching sport. Pure → tested.
// Switching changes words and rules for FUTURE weeks only; logged sessions, sets and check-ins are never touched
// (the plan sync regenerates future, unstarted sessions). A running camp or season is never ended without asking
// (decision 3).
import type { Camp, Season, Sport } from '../engine/types';
import { getSport, type SportConfig } from '../sports';
import { fill, vocabFor } from '../sports/tokens';

export interface SportChangePrompt {
  title: string;
  message: string;
  /**
   * Set when a running camp (or season) doesn't fit the new sport's way of planning: ask before ending it.
   * `ends` says which one the End button closes.
   */
  camp: { title: string; message: string; keep: string; end: string; ends: 'camp' | 'season' } | null;
}

/** `config` is injectable so the camp question is testable with any pair of configs. */
export function sportChangePrompt(
  from: Sport, to: Sport, camp: Camp | null,
  config: (id: Sport) => Pick<SportConfig, 'displayName' | 'periodization'> = getSport,
  season: Season | null = null,
): SportChangePrompt {
  const next = config(to);
  const was = config(from).periodization;
  const mismatch = was !== next.periodization;
  const campRunning = !!camp && camp.active && !camp.endedAt;
  const seasonRunning = !!season && season.active && !season.endedAt;
  const old = vocabFor(from);
  const ask = mismatch && (was === 'season' ? seasonRunning : campRunning);
  const how = next.periodization === 'season' ? 'a season, not a single date' : 'a single date, not a season';
  return {
    title: `Switch to ${next.displayName}?`,
    message: `Your plan will use ${next.displayName} words and rules from now on. Your history stays as it is.`,
    camp: ask ? {
      title: fill('End your {block}?', old),
      message: fill(`${next.displayName} plans around ${how}. End your {block} now, or keep it until you end it yourself. Your logs stay either way.`, old),
      keep: fill('Keep {block}', old),
      end: fill('End {block}', old),
      ends: was === 'season' ? 'season' : 'camp',
    } : null,
  };
}
