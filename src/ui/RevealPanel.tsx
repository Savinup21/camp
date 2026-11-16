// Onboarding reveal, beats one and two (shadow brief §5). Beat three (the paywall) follows "Start training" as before.
// Beat one: their week with its shadows and the exact count. Beat two (tap, or after 2.5s): Camp's week — leg blocks
// slide to their new days, the count steps down, then the honest reason line. Skipped case never renders this.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { say } from '../engine/reasons';
import type { Sport, SportSession } from '../engine/types';
import { revealHeadline, type Reveal } from '../state/reveal';
import { Button } from './Button';
import { Icon } from './Icon';
import { ShadowTimeline } from './ShadowTimeline';
import { T } from './Text';
import { color, motion, radius, space, themed } from './theme';

export const AUTO_ADVANCE_MS = 2500;
const COUNT_STEP_MS = 220;

interface Props {
  reveal: Reveal;
  sportSessions: readonly SportSession[];
  sport: Sport;
  reducedMotion: boolean;
  /** Fired once when beat two starts. tapped = the athlete skipped ahead before the auto-advance. */
  onAdvance?: (tapped: boolean) => void;
}

export function RevealPanel({ reveal, sportSessions, sport, reducedMotion, onAdvance }: Props) {
  const [beat, setBeat] = useState<'one' | 'two'>('one');
  const before = reveal.before!;
  const total = before.hardSessionsTotal;
  const from = before.hardSessionsShadowed;
  // Camp's own week is measured against the same hard sessions; its count is what the slide lands on.
  const to = reveal.after.hardSessionsShadowed;
  const shown = useCountTo(beat === 'two' ? to : from, reducedMotion);
  const advanced = useRef(false);

  const advance = (tapped: boolean) => {
    if (advanced.current) return;
    advanced.current = true;
    setBeat('two');
    onAdvance?.(tapped);
  };
  useEffect(() => {
    const t = setTimeout(() => advance(false), AUTO_ADVANCE_MS);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const clean = reveal.case === 'clean';
  return (
    <View style={styles.box}>
      <T variant="eyebrow" color={color.textMuted}>{beat === 'one' ? 'Your week now' : 'Your week with Camp'}</T>
      <T variant="title" accessibilityLiveRegion="polite">{revealHeadline(shown, total, sport)}</T>
      <ShadowTimeline
        weekStart={reveal.weekStart}
        sportSessions={sportSessions}
        sport={sport}
        before={{ lifts: reveal.beforeLifts, analysis: before }}
        after={{ lifts: reveal.afterLifts, analysis: reveal.after }}
        phase={beat === 'one' ? 'before' : 'after'}
        reducedMotion={reducedMotion}
        summary={beat === 'one'
          ? `Your current week. ${revealHeadline(from, total, sport)}`
          : `Your week with Camp. ${revealHeadline(to, total, sport)}`}
      />
      {clean && beat === 'one' && reveal.reason ? <T variant="callout">{say(reveal.reason)}</T> : null}
      {beat === 'one' ? (
        <Button label="See Camp’s week" kind="secondary" size="md" onPress={() => advance(true)} />
      ) : (
        <Animated.View entering={reducedMotion ? undefined : FadeIn.delay(600).duration(motion.small).easing(motion.easeOut)} style={{ gap: space.sm }}>
          {clean ? (
            <>
              <T variant="headline">Your legs were already clear. What Camp adds:</T>
              {reveal.adds.map((a) => (
                <View key={a} style={styles.add}>
                  <Icon name="checkmark.circle.fill" size={18} color={color.accent} />
                  <T variant="callout" style={{ flex: 1 }}>{a}</T>
                </View>
              ))}
            </>
          ) : reveal.reason ? <T variant="callout" style={{ fontWeight: '600' }}>{say(reveal.reason)}</T> : null}
        </Animated.View>
      )}
    </View>
  );
}

/** Steps a displayed count toward `target`, one per tick (a cut under reduced motion). */
function useCountTo(target: number, reduced: boolean): number {
  const [n, setN] = useState(target);
  useEffect(() => {
    if (reduced || n === target) { setN(target); return; }
    const t = setTimeout(() => setN((v) => v + Math.sign(target - v)), COUNT_STEP_MS);
    return () => clearTimeout(t);
  }, [n, target, reduced]);
  return n;
}

const styles = themed(() => ({
  box: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surfaceRaised },
  add: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
}));
