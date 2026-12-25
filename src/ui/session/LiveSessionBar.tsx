// FormX's active-workout bar: while a session is open, a slim bar floats above the tab bar on every tab —
// tap to jump back in. Hidden when nothing's in progress (or it was left open more than LIVE_HOURS ago).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useApp } from '../../state/AppData';
import { fmtElapsed, liveWorkout } from '../../state/sessionView';
import { Icon } from '../Icon';
import { sessionTitle } from '../labels';
import { Pressy } from '../Pressy';
import { T } from '../Text';
import { color, radius, space, themed } from '../theme';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

/** Rendered by the tabs layout's `tabBar` wrapper: positioned just above the tab bar. */
export function LiveSessionBar() {
  const { data } = useApp();
  const [now, setNow] = useState(Date.now());
  const w = liveWorkout(data.workouts, now);
  useEffect(() => {
    if (!w) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [w?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w) return null;
  const done = data.logs.filter((s) => s.sessionId === w.id).length;
  const planned = w.plan.exercises.filter((e) => !e.skipped).reduce((n, e) => n + e.sets, 0);
  return (
    <Animated.View entering={FadeInDown} exiting={FadeOutDown} style={styles.wrap} pointerEvents="box-none">
      <Pressy onPress={() => router.push({ pathname: '/session/[id]', params: { id: w.id } })} style={styles.bar} scaleTo={0.98}
        accessibilityRole="button" accessibilityLabel={`Session in progress: ${sessionTitle(w.plan)}, ${done} of ${planned} sets. Opens it`}>
        <View style={styles.dot} />
        <View style={{ flex: 1 }}>
          <T variant="subhead" numberOfLines={1} style={{ fontWeight: '700' }}>{sessionTitle(w.plan)}</T>
          <T variant="caption" color={color.textMuted}>{done}/{planned} sets</T>
        </View>
        <T style={styles.timer}>{fmtElapsed(now - Date.parse(w.startedAt))}</T>
        <Icon name="chevron.right" size={14} color={color.textMuted} />
      </Pressy>
    </Animated.View>
  );
}

const styles = themed(() => ({
  wrap: { position: 'absolute', left: space.md, right: space.md, bottom: '100%', marginBottom: space.sm },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingHorizontal: space.md, borderRadius: radius.md,
    backgroundColor: color.surfaceRaised, borderWidth: 1, borderColor: color.borderStrong,
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.success },
  timer: { fontFamily: MONO, fontSize: 14, fontWeight: '700', color: color.text },
}));
