// Empty-state illustrations (design polish Part 4): original, simple line art — accent strokes on the dark ground,
// matching the icon weight. Placeholders by design: swap any drawing here for final art without touching screens.
// Decorative only (EmptyState hides them from VoiceOver; the line carries the meaning).
import type { ReactElement } from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { color } from '../theme';

export type IllustrationName = 'restDay' | 'noSessions' | 'chart' | 'noFight' | 'freeWeekDone' | 'syncError';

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

const ART: Record<IllustrationName, () => ReactElement> = {
  restDay: RestDay, noSessions: NoSessions, chart: Chart, noFight: NoFight, freeWeekDone: FreeWeekDone, syncError: SyncError,
};

export function Illustration({ name, size }: { name: IllustrationName; size: number }) {
  const Art = ART[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Art />
    </Svg>
  );
}
