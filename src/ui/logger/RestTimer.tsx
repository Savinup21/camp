// Rest countdown from a stored end timestamp (not an interval count) — correct after backgrounding or a kill.
// The ring drains on the UI thread (Reanimated timing to the stored end); +30 s extends it with a short spring.
// The digits tick on a light 4×/s timer (text has to re-render to change); the ring never depends on it.
// Returning from the background re-syncs the ring to the real clock. Reduce Motion: no spring, same drain.
// At zero: one restDone haptic + a short chime (respects the silent switch), paired with the visual "Go" state.
import { useAudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Button } from '../Button';
import { haptics } from '../haptics';
import { SPRING } from '../motion';
import { T } from '../Text';
import { color, radius, space, themed } from '../theme';
import { ringFraction } from './restRing';

const CHIME = require('../../../assets/sounds/rest-done.wav') as number; // eslint-disable-line @typescript-eslint/no-require-imports
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const SIZE = 56;
const STROKE = 5;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function RestTimer({ endsAt, onAdd, onSkip }: { endsAt: number; onAdd: () => void; onSkip: () => void }) {
  const [now, setNow] = useState(Date.now());
  const player = useAudioPlayer(CHIME);
  const reduced = useReducedMotion();
  // The rest started when the timer first appeared; +30 s moves only the end.
  const startedAt = useRef(Date.now());
  const lastEnd = useRef(endsAt);
  // Already over when shown (e.g. reopened after the rest ended) → no buzz, just "Go".
  const buzzed = useRef(endsAt <= Date.now());
  const frac = useSharedValue(ringFraction(Date.now(), startedAt.current, endsAt));

  useEffect(() => {
    buzzed.current = endsAt <= Date.now();
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);

  // Drive the ring: from where it is now to empty, linearly, ending exactly at the stored end.
  useEffect(() => {
    const drain = () => {
      const t = Date.now();
      const target = ringFraction(t, startedAt.current, endsAt);
      const extended = endsAt > lastEnd.current;
      lastEnd.current = endsAt;
      cancelAnimation(frac);
      const toZero = withTiming(0, { duration: Math.max(0, endsAt - t), easing: Easing.linear });
      if (extended && !reduced) {
        frac.value = withSequence(withSpring(target, SPRING.snappy), toZero);
      } else {
        frac.value = target; // jump to the true position (first show, or back from the background)…
        frac.value = toZero; // …then drain from there
      }
    };
    drain();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') drain(); });
    return () => { sub.remove(); cancelAnimation(frac); };
  }, [endsAt, reduced, frac]);

  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  useEffect(() => {
    if (left !== 0 || buzzed.current) return;
    buzzed.current = true;
    haptics.restDone();
    try { player.seekTo(0); player.play(); } catch { /* sound is a nicety; the visual + haptic stand alone */ }
  }, [left, player]);

  const ring = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - frac.value) }));
  const done = left === 0;
  return (
    <View style={[styles.box, done ? styles.done : null]} accessibilityLiveRegion="polite"
      accessibilityLabel={done ? 'Rest over. Go.' : `Resting, ${left} seconds left`}>
      <View style={styles.ring} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Svg width={SIZE} height={SIZE}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={color.border} strokeWidth={STROKE} fill="none" />
          <AnimatedCircle
            cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={done ? color.success : color.accent} strokeWidth={STROKE} fill="none"
            strokeDasharray={`${CIRC} ${CIRC}`} strokeLinecap="round" animatedProps={ring}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
      </View>
      <View style={{ flex: 1 }}>
        <T variant="eyebrow" color={done ? color.success : color.textMuted}>{done ? 'Rest over' : 'Rest'}</T>
        <T variant="title" tabular color={done ? color.success : color.text}>{done ? 'Go' : fmt(left)}</T>
      </View>
      {!done ? <Button label="+30s" kind="secondary" onPress={onAdd} accessibilityHint="Adds 30 seconds of rest" /> : null}
      <Button label={done ? 'Dismiss' : 'Skip'} kind="ghost" onPress={onSkip} />
    </View>
  );
}

const styles = themed(() => ({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised },
  done: { borderWidth: 1, borderColor: color.success },
  ring: { width: SIZE, height: SIZE },
}));
