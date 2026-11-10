// Planned session: preview → start → logger. Completed sessions go to their summary.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { track } from '../../src/analytics/track';
import { getExercise, startOfWeek, type PlannedSession } from '../../src/engine';
import { useApp } from '../../src/state/AppData';
import { findPlanned, useAdjustMode } from '../../src/state/plan';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { Logger } from '../../src/ui/logger/Logger';
import { Pressy } from '../../src/ui/Pressy';
import { safely } from '../../src/ui/safely';
import { SessionCard } from '../../src/ui/SessionCard';
import { T } from '../../src/ui/Text';
import { color, GUTTER, space } from '../../src/ui/theme';

export default function SessionScreen() {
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
  if (workout) return <Logger plan={workout.plan} profile={data.profile} />;

  const start = async () => {
    setStarting(true);
    const w = await safely('start the session', () => actions.startWorkout(plan));
    if (!w) { setStarting(false); return; }
    track('session_started', { kind: plan.kind, phase: plan.phase });
    // First session of a deload week marks the deload as started.
    const deloadAlreadyRunning = data.workouts.some((x) => x.plan.deload && startOfWeek(x.date) === startOfWeek(plan.date));
    if (plan.deload && !deloadAlreadyRunning) track('deload_started', { trigger: plan.deload });
  };
  return <Preview plan={plan} onStart={start} starting={starting} />;
}

function Preview({ plan, onStart, starting }: { plan: PlannedSession; onStart: () => void; starting: boolean }) {
  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressy onPress={() => router.back()} accessibilityLabel="Close" style={styles.iconBtn}>
          <Icon name="xmark" size={18} color={color.textMuted} />
        </Pressy>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <SessionCard session={plan} />
        {plan.warmup.items.length > 0 ? (
          <Card style={{ gap: space.sm }}>
            <T variant="eyebrow" color={color.textMuted}>Warm-up · {plan.warmup.minutes} min</T>
            {plan.warmup.items.map((w) => <T key={w} variant="subhead">• {w}</T>)}
          </Card>
        ) : null}
        {plan.exercises.map((e, i) => {
          const ex = getExercise(e.exerciseId);
          return (
            <View key={`${e.exerciseId}-${i}`} style={{ gap: 2 }}>
              <T variant="headline">{i + 1}. {ex.name}</T>
              <T variant="footnote" color={color.textMuted}>{ex.cues.join(' · ')}</T>
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <Button label="Start session" icon="play.fill" onPress={onStart} loading={starting} />
      </View>
    </SafeAreaView>
  );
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  top: { paddingHorizontal: GUTTER - 8, paddingTop: space.sm, flexDirection: 'row' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: GUTTER, paddingBottom: space.xxl, gap: space.lg },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.sm },
});
