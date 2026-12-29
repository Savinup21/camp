// Planned session: the FormX-style list — a read-only preview with Start, then the live list. Completed → summary.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { track, trackOnce } from '../../src/analytics/track';
import { startOfWeek } from '../../src/engine';
import { useApp } from '../../src/state/AppData';
import { findPlanned, useAdjustMode } from '../../src/state/plan';
import { Button } from '../../src/ui/Button';
import { safely } from '../../src/ui/safely';
import { SessionScreen } from '../../src/ui/session/SessionScreen';
import { T } from '../../src/ui/Text';
import { color, GUTTER, space, themed } from '../../src/ui/theme';

export default function SessionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, actions } = useApp();
  const workout = data.workouts.find((w) => w.id === id);
  const mode = useAdjustMode();
  const planned = useMemo(() => (id ? findPlanned(data, id, mode) : null), [data, id, mode]);
  const plan = workout?.plan ?? planned;
  const [starting, setStarting] = useState(false);

  if (!data.profile) return null;
  if (workout?.completedAt) return <Redirect href={{ pathname: '/summary/[id]', params: { id: workout.id } }} />;
  if (!plan) return <Missing />;
  if (workout) return <SessionScreen plan={workout.plan} profile={data.profile} workout={workout} />;

  const start = async () => {
    setStarting(true);
    const w = await safely('start the session', () => actions.startWorkout(plan));
    if (!w) { setStarting(false); return; }
    track('session_started', { kind: plan.kind, phase: plan.phase });
    trackOnce('first_workout_started', { kind: plan.kind });
    // First session of a deload week marks the deload as started.
    const deloadAlreadyRunning = data.workouts.some((x) => x.plan.deload && startOfWeek(x.date) === startOfWeek(plan.date));
    if (plan.deload && !deloadAlreadyRunning) track('deload_started', { trigger: plan.deload });
  };
  return <SessionScreen plan={plan} profile={data.profile} onStart={start} starting={starting} />;
}

function Missing() {
  return (
    <SafeAreaView style={[styles.root, { alignItems: 'center', justifyContent: 'center', gap: space.md, padding: GUTTER }]}>
      <T variant="title3" center>This session isn’t in your plan anymore</T>
      <T variant="callout" color={color.textMuted} center>Your schedule changed, so the plan moved it.</T>
      <Button label="Back to Today" kind="secondary" onPress={() => router.back()} />
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  top: { paddingHorizontal: GUTTER - 8, paddingTop: space.sm, flexDirection: 'row' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: GUTTER, paddingBottom: space.xxl, gap: space.lg },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.sm },
}));
