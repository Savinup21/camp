import { router, useLocalSearchParams } from 'expo-router';
import { useState, useEffect } from 'react';
import { SessionEditor } from '../../src/ui/SessionEditor';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, FadeIn } from 'react-native-reanimated';
import { CountUp } from '../../src/ui/CountUp';
import { haptics } from '../../src/ui/haptics';
import { SPRING } from '../../src/ui/motion';
import { getExercise, weekdayOf } from '../../src/engine';
import { useApp } from '../../src/state/AppData';
import { nextSession } from '../../src/state/plan';
import { summarize } from '../../src/state/sessionLogic';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/controls';
import { ProNudge } from '../../src/ui/Locked';
import { usePro } from '../../src/purchases/ProProvider';
import { Icon } from '../../src/ui/Icon';
import { DAY_SHORT, longDate, sessionTitle } from '../../src/ui/labels';
import { Screen } from '../../src/ui/Screen';
import { T } from '../../src/ui/Text';
import { color, motion, space } from '../../src/ui/theme';
import { maybeAskForReview } from '../../src/lib/review';

/** The PR pulse waits for the stats to land first. */
const DURATION_PR_DELAY = 420;

export default function Summary() {
  // fresh = arrived straight from finishing: the stats count up and a new best gets its one highlight + haptic.
  const { id, edit, fresh } = useLocalSearchParams<{ id: string; edit?: string; fresh?: string }>();
  const justFinished = fresh === '1';
  const [editing, setEditing] = useState(edit === '1');
  const { data } = useApp();
  const { pro } = usePro();
  const reduced = useReducedMotion();
  const w = data.workouts.find((x) => x.id === id);
  const completed = data.workouts.filter((x) => x.status === 'finished').length;
  useEffect(() => { if (w?.status === 'finished' && !edit) void maybeAskForReview(completed); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // One short highlight for a new best: a single pulse and one heavy tap — never repeated, never blocking Done.
  const prPulse = useSharedValue(1);
  const prStyle = useAnimatedStyle(() => ({ transform: [{ scale: prPulse.value }] }));
  const hasPr = !!data.profile && !!w && summarize(w.plan, data.logs.filter((s) => s.sessionId === w.id), data.logs).prs.length > 0;
  useEffect(() => {
    if (!justFinished || !hasPr) return;
    haptics.pr();
    if (!reduced) prPulse.value = withDelay(DURATION_PR_DELAY, withSequence(withTiming(1.04, { duration: 140 }), withSpring(1, SPRING.snappy)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data.profile) return null;
  if (!w) {
    return (
      <Screen title="Session" footer={<Button label="Close" kind="secondary" onPress={() => router.back()} />}>
        <T variant="callout" color={color.textMuted}>This session isn’t on this phone anymore. If you’re signed in, it’ll come back with your next sync.</T>
      </Screen>
    );
  }
  if (editing) {
    return (
      <Screen title="Edit session" subtitle={`${sessionTitle(w.plan)} · ${longDate(w.date, weekdayOf(w.date))}`}>
        <SessionEditor w={w} profile={data.profile} onDone={() => setEditing(false)} />
      </Screen>
    );
  }
  const units = data.profile.units;
  const sets = data.logs.filter((s) => s.sessionId === w.id);
  const sum = summarize(w.plan, sets, data.logs);
  const next = nextSession(data, w.date);
  const byExercise = w.plan.exercises
    .map((pe) => ({ pe, sets: sets.filter((s) => s.exerciseId === pe.exerciseId) }))
    .filter((g) => g.sets.length > 0);
  // The first loaded lift (the main one comes first in the plan): what Pro would chart.
  const chartable = byExercise.map(({ pe, sets: s }) => ({ pe, top: s.reduce((b, x) => ((x.load ?? 0) > (b.load ?? 0) ? x : b), s[0]) }))
    .find((x) => x.top.load !== undefined && x.top.load > 0);

  return (
    <Screen
      title={w.completedAt ? 'Session done' : 'Session'}
      subtitle={`${sessionTitle(w.plan)} · ${longDate(w.date, weekdayOf(w.date))}`}
      footer={(
        <View style={{ gap: space.xs }}>
          <Button label="Done" onPress={() => router.back()} />
          {w.completedAt ? <Button label="Edit session" kind="ghost" size="md" icon="pencil" onPress={() => setEditing(true)} /> : null}
          {w.completedAt && w.plan.exercises.some((e) => !e.skipped) ? (
            <Button label="Save as workout" kind="ghost" size="md" icon="square.and.arrow.down"
              onPress={() => router.push({ pathname: '/workout-edit', params: { session: w.id } })} />
          ) : null}
        </View>
      )}
    >
      {/* Rare moment → small delight: the check pops in once. */}
      <Animated.View entering={(reduced ? FadeIn : FadeInDown).duration(260).easing(motion.easeOut)} style={styles.stats}>
        <Icon name="checkmark.seal.fill" size={36} color={color.success} />
        <View style={styles.stat}>{w.durationMin != null ? <CountUp value={w.durationMin} animate={justFinished} /> : <T variant="title" tabular>—</T>}<T variant="caption" color={color.textMuted}>MINUTES</T></View>
        <View style={styles.stat}><CountUp value={sets.length} animate={justFinished} /><T variant="caption" color={color.textMuted}>SETS</T></View>
      </Animated.View>
      {w.extra || w.plan.origin === 'custom' ? (
        <T variant="footnote" color={color.textMuted}>{w.plan.origin === 'custom' ? 'Your own workout' : 'Planned session'}{w.extra ? ' · extra, on top of the plan' : ''}</T>
      ) : null}
      {w.note ? <Card><T variant="footnote">{w.note}</T></Card> : null}
      {sum.prs.length > 0 ? (
        <Animated.View style={prStyle}>
        <Card style={{ gap: space.xs, borderColor: color.accent }}>
          <View style={styles.row}>
            <Icon name="trophy.fill" size={18} color={color.accent} />
            <T variant="headline">{sum.prs.length === 1 ? 'New best' : `${sum.prs.length} new bests`}</T>
          </View>
          {sum.prs.map((p) => (
            <T key={p.exerciseId} variant="subhead" tabular>
              {getExercise(p.exerciseId).name}: {p.load} {units} × {p.reps} (was {p.previous})
            </T>
          ))}
        </Card>
        </Animated.View>
      ) : null}
      {sum.skipped > 0 ? (
        <T variant="footnote" color={color.textMuted}>{sum.skipped} exercise{sum.skipped === 1 ? '' : 's'} skipped — only logged sets count toward progress.</T>
      ) : null}
      {byExercise.length === 0 ? (
        <T variant="callout" color={color.textMuted}>No sets logged this time.</T>
      ) : byExercise.map(({ pe, sets: s }) => {
        const top = s.reduce((best, x) => ((x.load ?? 0) > (best.load ?? 0) ? x : best), s[0]);
        return (
          <Card key={pe.exerciseId} style={{ gap: 4 }}>
            <T variant="headline">{getExercise(pe.exerciseId).name}</T>
            <T variant="subhead" color={color.textMuted} tabular>
              {s.length} set{s.length === 1 ? '' : 's'}{top.load !== undefined ? ` · top ${top.load} ${units} × ${top.reps}` : ` · best ${Math.max(...s.map((x) => x.reps))}`}
            </T>
            {[...s].sort((a, b) => a.setIndex - b.setIndex).map((x, i) => (
              <T key={x.id} variant="footnote" color={color.textFaint} tabular>
                Set {i + 1}: {x.reps}{x.load !== undefined ? ` × ${x.load} ${units}` : ''}{x.rir !== undefined ? ` · RIR ${x.rir === 4 ? '4+' : x.rir}` : ''}
              </T>
            ))}
          </Card>
        );
      })}
      {!pro && chartable ? (
        <ProNudge source="summary" title={`Watch your ${getExercise(chartable.pe.exerciseId).name.toLowerCase()} climb`}
          body={`Today’s top set: ${chartable.top.load} ${units} × ${chartable.top.reps}. Pro charts your top set every session, for every lift.`} />
      ) : null}
      {next ? (
        <Card style={{ gap: 4 }}>
          <T variant="eyebrow" color={color.textMuted}>Next · {DAY_SHORT[weekdayOf(next.date)]}</T>
          <T variant="headline">{sessionTitle(next)}</T>
          <T variant="subhead" color={color.textMuted}>{next.why}</T>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', alignItems: 'center', gap: space.xl, paddingVertical: space.sm },
  stat: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
