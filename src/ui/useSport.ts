// The athlete's sport config and words, for screens (all-sports brief, Part 1). Copy fills its {tokens} from here.
import { getSport, type SportConfig, type SportId } from '../sports';
import { fill, planVocab, type Vocab } from '../sports/tokens';
import { useApp } from '../state/AppData';

export interface SportWords {
  sport: SportConfig<SportId>;
  /** The words: sport vocab, with the active camp's event type as the event word. */
  v: Vocab;
  /** Fill a template with these words. */
  t: (template: string) => string;
}

export function sportWords(sport: string | null | undefined, camp?: Parameters<typeof planVocab>[1]): SportWords {
  const v = planVocab(sport, camp);
  return { sport: getSport(sport), v, t: (s) => fill(s, v) };
}

/** Current profile's sport (fallback: the neutral `other` config before a profile exists). */
export function useSport(): SportWords {
  const { data } = useApp();
  // A camp's event type names the event only for date-driven sports; season sports use their own event word.
  const season = getSport(data.profile?.sport).periodization === 'season';
  return sportWords(data.profile?.sport, season ? null : data.camp);
}
