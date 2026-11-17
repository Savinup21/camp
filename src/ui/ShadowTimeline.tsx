// Shadow timeline: sport sessions (upper lane), lifting (lower lane), and the 48h shadow each heavy-leg day casts
// forward — full for 24h, fading to nothing by 48h. Geometry is in hours (shadowLayout.ts), scaled to the width here.
// Motion: on `phase` → 'after', leg blocks SLIDE to Camp's days and their shadows slide with them (the movement is
// the point — never a cross-fade). Reduced motion: a cut. The shadow is never the only signal: shadowed sessions get
// an icon, and every one is listed below in words (with a VoiceOver line).
import { useEffect, useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { say } from '../engine/reasons';
import { weekdayOf } from '../engine/dates';
import { SHADOW_FULL_HOURS, SHADOW_HOURS } from '../engine/shadow';
import type { Sport, SportSession } from '../engine/types';
import { shadowA11y } from '../state/reveal';
import { Icon } from './Icon';
import { DAY_SHORT } from './labels';
import { blockLabel, liftMarks, pairTracks, sportMarks, sportShadowState, WEEK_HOURS, type ShadowSide, type SportShadow, type Track } from './shadowLayout';
import { T } from './Text';
import { color, intensityColor, onTint, radius, space, themed } from './theme';

export type { ShadowSide };

interface Props {
  weekStart: string;
  sportSessions: readonly SportSession[];
  sport: Sport;
  /** Their week. null → only `after` is drawn (no comparison). */
  before: ShadowSide | null;
  after: ShadowSide;
  phase: 'before' | 'after';
  reducedMotion: boolean;
  /** One-sentence summary for VoiceOver (the plot is one image to it). */
  summary: string;
}

const SPORT_LANE = 30;
const LIFT_LANE = 22;
const LANE_GAP = 10;
const PLOT_H = SPORT_LANE + LANE_GAP + LIFT_LANE;
const SLIDE_MS = 900;
/** Shadow darkness at full strength. Tuned by eye; see §10 notes in the milestone report. */
const SHADOW_ALPHA = 0.3;
const DIM: Record<SportShadow | 'none', number> = { severe: 0.35, moderate: 0.55, warning: 0.85, none: 1 };

const lerp = (from: number | null, to: number | null, p: number): number => {
  'worklet';
  const a = from ?? to ?? 0;
  const b = to ?? from ?? 0;
  return a + (b - a) * p;
};

export function ShadowTimeline({ weekStart, sportSessions, sport, before, after, phase, reducedMotion, summary }: Props) {
  const [w, setW] = useState(0);
  const p = useSharedValue(before && phase === 'before' ? 0 : 1);
  useEffect(() => {
    const target = !before || phase === 'after' ? 1 : 0;
    // Only before→after slides; entering 'before' jumps (so a re-armed slide never plays backwards).
    p.value = reducedMotion || target === 0 ? target : withTiming(target, { duration: SLIDE_MS, easing: Easing.inOut(Easing.cubic) });
  }, [phase, before, reducedMotion, p]);

  const tracks = useMemo(
    () => pairTracks(before ? liftMarks(before.lifts, weekStart) : [], liftMarks(after.lifts, weekStart)),
    [before, after, weekStart],
  );
  const sports = useMemo(() => sportMarks(sportSessions), [sportSessions]);
  const stateBefore = useMemo(() => sportShadowState(before?.analysis ?? null), [before]);
  const stateAfter = useMemo(() => sportShadowState(after.analysis), [after]);
  const side = !before || phase === 'after' ? after : before;
  const colW = w / 7;
  const narrow = colW < 40;

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.days} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {DAY_SHORT.map((d) => (
          <T key={d} variant="caption" color={color.textMuted} center style={{ flex: 1 }} maxFontSizeMultiplier={1.6}>
            {narrow ? d.charAt(0) : d}
          </T>
        ))}
      </View>
      <View
        style={styles.plot}
        onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
      >
        {w > 0 ? (
          <>
            {[1, 2, 3, 4, 5, 6].map((d) => <View key={d} style={[styles.rule, { left: d * colW }]} />)}
            {tracks.filter((t) => t.heavy).map((t) => <ShadowBand key={`s-${t.key}`} track={t} p={p} w={w} />)}
            {sports.map((m) => (
              <SportChip key={m.key} x={m.x} w={w} colW={colW} tint={intensityColor[m.intensity]} technical={m.intensity === 'technical'}
                from={stateBefore[m.key] ?? 'none'} to={stateAfter[m.key] ?? 'none'} p={p} />
            ))}
            {tracks.map((t) => <LiftBlock key={`l-${t.key}`} track={t} p={p} w={w} colW={colW} />)}
          </>
        ) : null}
      </View>
      <Legend />
      {side.analysis.conflicts.length > 0 ? (
        <View style={{ gap: space.xs }}>
          {side.analysis.conflicts.map((c) => (
            <View key={`${c.date}|${c.sportSessionId}`} style={styles.line} accessible accessibilityLabel={shadowA11y(c, side.lifts, sport)}>
              <Icon name="exclamationmark.triangle.fill" size={14} color={c.orderUnknown ? color.textMuted : color.warning} />
              <T variant="footnote" style={{ flex: 1 }}>
                <T variant="footnote" style={{ fontWeight: '600' }}>{DAY_SHORT[weekdayOf(c.date)]} </T>
                {say(c.reason)}
              </T>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** 48h wide: solid for 24h, then a linear fade. Drawn twice (x and x−168) so a late-week shadow wraps to Monday. */
function ShadowBand({ track, p, w }: { track: Track; p: SharedValue<number>; w: number }) {
  const width = (SHADOW_HOURS / WEEK_HOURS) * w;
  const main = useAnimatedStyle(() => ({
    transform: [{ translateX: (lerp(track.from, track.to, p.value) / WEEK_HOURS) * w }],
    opacity: track.from === null ? p.value : track.to === null ? 1 - p.value : 1,
  }));
  const wrap = useAnimatedStyle(() => ({
    transform: [{ translateX: ((lerp(track.from, track.to, p.value) - WEEK_HOURS) / WEEK_HOURS) * w }],
    opacity: track.from === null ? p.value : track.to === null ? 1 - p.value : 1,
  }));
  const solid = SHADOW_FULL_HOURS / SHADOW_HOURS;
  const band = (
    <Svg width={width} height={PLOT_H}>
      <Defs>
        <LinearGradient id="shadow" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={color.text} stopOpacity={SHADOW_ALPHA} />
          <Stop offset={String(solid)} stopColor={color.text} stopOpacity={SHADOW_ALPHA} />
          <Stop offset="1" stopColor={color.text} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={PLOT_H} fill="url(#shadow)" />
    </Svg>
  );
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.band, { width }, main]}>{band}</Animated.View>
      <Animated.View pointerEvents="none" style={[styles.band, { width }, wrap]}>{band}</Animated.View>
    </>
  );
}

function SportChip({ x, w, colW, tint, technical, from, to, p }: {
  x: number; w: number; colW: number; tint: string; technical: boolean; from: SportShadow | 'none'; to: SportShadow | 'none'; p: SharedValue<number>;
}) {
  const cw = Math.max(10, colW * 0.42);
  const left = (x / WEEK_HOURS) * w - cw / 2;
  const chip = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 1], [DIM[from], DIM[to]]) }));
  const mark = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 1], [from === 'severe' || from === 'moderate' ? 1 : 0, to === 'severe' || to === 'moderate' ? 1 : 0]),
  }));
  return (
    <>
      <Animated.View style={[styles.chip, { left, width: cw, backgroundColor: technical ? color.surfaceRaised : tint, borderColor: tint }, chip]} />
      <Animated.View style={[styles.mark, { left: left + cw / 2 - 7 }, mark]}>
        <Icon name="exclamationmark.triangle.fill" size={14} color={color.warning} />
      </Animated.View>
    </>
  );
}

function LiftBlock({ track, p, w, colW }: { track: Track; p: SharedValue<number>; w: number; colW: number }) {
  const bw = Math.max(10, colW * 0.42);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (lerp(track.from, track.to, p.value) / WEEK_HOURS) * w - bw / 2 }],
    opacity: track.from === null ? p.value : track.to === null ? 1 - p.value : 1,
  }));
  const label = track.heavy && bw >= 22 ? blockLabel(track.groups) : '';
  return (
    <Animated.View style={[styles.lift, { width: bw }, track.heavy ? styles.liftHeavy : styles.liftLight, style]}>
      {label ? <T variant="caption" color={onTint(color.accent)} style={styles.liftText} maxFontSizeMultiplier={1} numberOfLines={1}>{label}</T> : null}
    </Animated.View>
  );
}

function Legend() {
  return (
    <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={styles.key}><View style={[styles.swatch, styles.liftHeavy]} /><T variant="caption" color={color.textMuted}>Heavy legs</T></View>
      <View style={styles.key}><View style={[styles.swatch, styles.liftLight]} /><T variant="caption" color={color.textMuted}>Other lifting</T></View>
      <View style={styles.key}><View style={[styles.swatch, styles.shadowSwatch]} /><T variant="caption" color={color.textMuted}>48h shadow</T></View>
    </View>
  );
}

const styles = themed(() => ({
  days: { flexDirection: 'row' },
  plot: { height: PLOT_H + space.sm * 2, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: color.surface, overflow: 'hidden' },
  rule: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: color.border },
  band: { position: 'absolute', top: space.sm, left: 0, height: PLOT_H },
  chip: { position: 'absolute', top: space.sm + 4, height: SPORT_LANE - 8, borderRadius: radius.sm, borderWidth: 1.5 },
  mark: { position: 'absolute', top: space.sm + SPORT_LANE - 6 },
  lift: { position: 'absolute', left: 0, top: space.sm + SPORT_LANE + LANE_GAP, height: LIFT_LANE, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  liftHeavy: { backgroundColor: color.accent },
  liftLight: { borderWidth: 1.5, borderColor: color.accent, backgroundColor: color.surface },
  liftText: { fontSize: 9, lineHeight: 11, fontWeight: '800', letterSpacing: 0.3, textAlign: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 10, borderRadius: 3 },
  shadowSwatch: { backgroundColor: color.text, opacity: SHADOW_ALPHA },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
}));
