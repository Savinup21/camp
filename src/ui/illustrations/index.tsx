// Empty-state illustrations (design polish Part 4): original, simple line art — accent strokes on the dark ground,
// matching the icon weight. Placeholders by design: swap any drawing here for final art without touching screens.
// Decorative only (EmptyState hides them from VoiceOver; the line carries the meaning).
import type { ReactElement } from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { color } from '../theme';

export type IllustrationName = 'restDay' | 'noSessions' | 'chart' | 'noFight' | 'freeWeekDone' | 'syncError' | 'sport';

const S = 2.5; // stroke weight, in a 120×120 box
const line = () => ({ stroke: color.accent, strokeWidth: S, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' });
const faint = () => ({ stroke: color.textFaint, strokeWidth: S, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' });

function RestDay() {
  return (
    <>
      {/* A crescent moon over a barbell left resting on the floor. */}
      <Path d="M70 22a22 22 0 1 0 22 30 18 18 0 1 1-22-30z" {...line()} />
      <Line x1="18" y1="92" x2="102" y2="92" {...faint()} />
      <Line x1="34" y1="84" x2="86" y2="84" {...line()} />
      <Rect x="26" y="74" width="8" height="20" rx="2" {...line()} />
      <Rect x="86" y="74" width="8" height="20" rx="2" {...line()} />
    </>
  );
}

function NoSessions() {
  return (
    <>
      {/* An empty log page waiting for its first line. */}
      <Rect x="30" y="18" width="60" height="84" rx="6" {...line()} />
      <Line x1="42" y1="40" x2="78" y2="40" {...faint()} />
      <Line x1="42" y1="54" x2="78" y2="54" {...faint()} />
      <Line x1="42" y1="68" x2="64" y2="68" {...faint()} />
      <Circle cx="78" cy="84" r="9" {...line()} />
      <Line x1="78" y1="79" x2="78" y2="89" {...line()} />
      <Line x1="73" y1="84" x2="83" y2="84" {...line()} />
    </>
  );
}

function Chart() {
  return (
    <>
      {/* Axes, two points, and the line they're about to start. */}
      <Path d="M22 22v76h78" {...faint()} />
      <Circle cx="44" cy="74" r="5" {...line()} />
      <Circle cx="74" cy="54" r="5" {...line()} />
      <Path d="M48 71l22-14" {...line()} />
      <Path d="M79 51l14-9" stroke={color.accent} strokeWidth={S} strokeLinecap="round" strokeDasharray="2 7" fill="none" />
    </>
  );
}

function NoFight() {
  return (
    <>
      {/* A blank calendar with a flag ready to plant. */}
      <Rect x="20" y="30" width="64" height="62" rx="6" {...faint()} />
      <Line x1="20" y1="46" x2="84" y2="46" {...faint()} />
      <Line x1="36" y1="22" x2="36" y2="36" {...faint()} />
      <Line x1="68" y1="22" x2="68" y2="36" {...faint()} />
      <Line x1="88" y1="40" x2="88" y2="98" {...line()} />
      <Path d="M88 42h18l-6 9 6 9H88" {...line()} />
    </>
  );
}

function FreeWeekDone() {
  return (
    <>
      {/* A week with its days filled in, and a padlock on the next one. */}
      <Rect x="14" y="40" width="56" height="44" rx="6" {...faint()} />
      <Line x1="24" y1="56" x2="60" y2="56" {...faint()} />
      <Line x1="24" y1="68" x2="50" y2="68" {...faint()} />
      <Rect x="70" y="58" width="34" height="28" rx="5" {...line()} />
      <Path d="M77 58v-8a10 10 0 0 1 20 0v8" {...line()} />
      <Line x1="87" y1="68" x2="87" y2="76" {...line()} />
    </>
  );
}

function SyncError() {
  return (
    <>
      {/* A cloud with a gap in it, and the phone that still holds everything. */}
      <Path d="M30 62a14 14 0 0 1 4-27 20 20 0 0 1 38-4 15 15 0 0 1 16 22" {...faint()} />
      <Line x1="58" y1="66" x2="70" y2="54" {...faint()} />
      <Rect x="44" y="62" width="32" height="44" rx="6" {...line()} />
      <Line x1="56" y1="98" x2="64" y2="98" {...line()} />
      <Path d="M54 80l5 5 9-10" {...line()} />
    </>
  );
}

// ---------- sport marks (all-sports Part 3) ----------
// Plain objects from each sport, never a person, team or brand. Placeholders: swap in final art per sport below.

function SportDefault() {
  return (
    <>
      {/* A loaded barbell. */}
      <Line x1="16" y1="60" x2="104" y2="60" {...line()} />
      <Rect x="28" y="42" width="10" height="36" rx="3" {...line()} />
      <Rect x="82" y="42" width="10" height="36" rx="3" {...line()} />
      <Rect x="18" y="48" width="8" height="24" rx="2" {...faint()} />
      <Rect x="94" y="48" width="8" height="24" rx="2" {...faint()} />
    </>
  );
}

function SportGlove() {
  return (
    <>
      {/* A padded glove, cuff at the bottom. */}
      <Path d="M40 70V44a20 20 0 0 1 40 0v30a14 14 0 0 1-14 14H54a14 14 0 0 1-14-14z" {...line()} />
      <Path d="M40 62h-6a8 8 0 0 1 0-16h6" {...line()} />
      <Rect x="46" y="88" width="30" height="14" rx="3" {...faint()} />
    </>
  );
}

function SportKick() {
  return (
    <>
      {/* A shin guard and two speed lines. */}
      <Path d="M48 20h24v58a12 12 0 0 1-24 0z" {...line()} />
      <Line x1="52" y1="34" x2="68" y2="34" {...faint()} />
      <Line x1="52" y1="48" x2="68" y2="48" {...faint()} />
      <Line x1="22" y1="70" x2="38" y2="70" {...faint()} />
      <Line x1="26" y1="84" x2="40" y2="84" {...faint()} />
    </>
  );
}

function SportWraps() {
  return (
    <>
      {/* Hand wraps rolled up, one loose end. */}
      <Circle cx="44" cy="62" r="18" {...line()} />
      <Circle cx="44" cy="62" r="8" {...faint()} />
      <Path d="M62 62h30a8 8 0 0 1 0 16H70" {...line()} />
    </>
  );
}

function SportOpenGlove() {
  return (
    <>
      {/* An open-finger glove. */}
      <Rect x="36" y="40" width="48" height="44" rx="10" {...line()} />
      <Line x1="48" y1="40" x2="48" y2="30" {...faint()} />
      <Line x1="60" y1="40" x2="60" y2="28" {...faint()} />
      <Line x1="72" y1="40" x2="72" y2="30" {...faint()} />
      <Rect x="42" y="84" width="36" height="14" rx="3" {...line()} />
    </>
  );
}

function SportBelt() {
  return (
    <>
      {/* A tied belt. */}
      <Line x1="14" y1="58" x2="106" y2="58" {...line()} />
      <Line x1="14" y1="68" x2="106" y2="68" {...line()} />
      <Rect x="52" y="52" width="16" height="22" rx="3" {...line()} />
      <Path d="M56 74l-10 26M64 74l10 26" {...line()} />
      <Line x1="90" y1="58" x2="90" y2="68" {...faint()} />
    </>
  );
}

function SportMat() {
  return (
    <>
      {/* A mat seen from above: outer circle, inner circle, start lines. */}
      <Circle cx="60" cy="60" r="44" {...faint()} />
      <Circle cx="60" cy="60" r="16" {...line()} />
      <Line x1="54" y1="56" x2="54" y2="64" {...line()} />
      <Line x1="66" y1="56" x2="66" y2="64" {...line()} />
    </>
  );
}

function SportWatch() {
  return (
    <>
      {/* A stopwatch. */}
      <Circle cx="60" cy="66" r="34" {...line()} />
      <Line x1="60" y1="66" x2="60" y2="46" {...line()} />
      <Line x1="60" y1="66" x2="74" y2="74" {...faint()} />
      <Rect x="52" y="20" width="16" height="10" rx="2" {...line()} />
    </>
  );
}

/** `{state}.{illustrationId}` variants; anything missing falls back to the plain `{state}` drawing. */
const VARIANTS: Record<string, () => ReactElement> = {
  'sport.boxing': SportGlove, 'sport.kickboxing': SportKick, 'sport.muay_thai': SportWraps, 'sport.mma': SportOpenGlove,
  'sport.bjj': SportBelt, 'sport.wrestling': SportMat, 'sport.other': SportWatch,
};

/** The drawing for a state and a sport's illustrationId (falls back to the default drawing). */
export function artKey(name: IllustrationName, variant?: string | null): string {
  return variant && VARIANTS[`${name}.${variant}`] ? `${name}.${variant}` : name;
}

const ART: Record<IllustrationName, () => ReactElement> = {
  restDay: RestDay, noSessions: NoSessions, chart: Chart, noFight: NoFight, freeWeekDone: FreeWeekDone, syncError: SyncError, sport: SportDefault,
};

export function Illustration({ name, size, variant }: { name: IllustrationName; size: number; variant?: string | null }) {
  const key = artKey(name, variant);
  const Art = VARIANTS[key] ?? ART[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Art />
    </Svg>
  );
}
