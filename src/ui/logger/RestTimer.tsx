// Rest countdown from a stored end timestamp (not an interval count) — correct after backgrounding or a kill.
// Ticks itself (4×/s) so the logger doesn't re-render every second.
// At zero: one success haptic + a short chime (respects the silent switch), paired with the visual "Go" state.
import { useAudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../Button';
import { haptic } from '../haptics';
import { T } from '../Text';
import { color, radius, space } from '../theme';

const CHIME = require('../../../assets/sounds/rest-done.wav') as number; // eslint-disable-line @typescript-eslint/no-require-imports
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function RestTimer({ endsAt, onAdd, onSkip }: { endsAt: number; onAdd: () => void; onSkip: () => void }) {
  const [now, setNow] = useState(Date.now());
  const player = useAudioPlayer(CHIME);
  // Already over when shown (e.g. reopened after the rest ended) → no buzz, just "Go".
  const buzzed = useRef(endsAt <= Date.now());
  useEffect(() => {
    buzzed.current = endsAt <= Date.now();
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  useEffect(() => {
    if (left !== 0 || buzzed.current) return;
    buzzed.current = true;
    haptic.success();
    try { player.seekTo(0); player.play(); } catch { /* sound is a nicety; the visual + haptic stand alone */ }
  }, [left, player]);

  const done = left === 0;
  return (
    <View style={[styles.box, done ? styles.done : null]} accessibilityLiveRegion="polite"
      accessibilityLabel={done ? 'Rest over. Go.' : `Resting, ${left} seconds left`}>
      <View style={{ flex: 1 }}>
        <T variant="eyebrow" color={done ? color.success : color.textMuted}>{done ? 'Rest over' : 'Rest'}</T>
        <T variant="title" tabular color={done ? color.success : color.text}>{done ? 'Go' : fmt(left)}</T>
      </View>
      {!done ? <Button label="+30s" kind="secondary" onPress={onAdd} accessibilityHint="Adds 30 seconds of rest" /> : null}
      <Button label={done ? 'Dismiss' : 'Skip'} kind="ghost" onPress={onSkip} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised },
  done: { borderWidth: 1, borderColor: color.success },
});
