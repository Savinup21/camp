import { router, useLocalSearchParams } from 'expo-router';
import { useState, useEffect } from 'react';
import { SessionEditor } from '../../src/ui/SessionEditor';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion, FadeIn } from 'react-native-reanimated';
import { getExercise, weekdayOf } from '../../src/engine';
import { useApp } from '../../src/state/AppData';
import { nextSession } from '../../src/state/plan';
import { summarize } from '../../src/state/sessionLogic';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { DAY_SHORT, longDate } from '../../src/ui/labels';
import { Screen } from '../../src/ui/Screen';
import { T } from '../../src/ui/Text';
import { color, kindLabel, motion, space } from '../../src/ui/theme';
import { maybeAskForReview } from '../../src/lib/review';

export default function Summary() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const [editing, setEditing] = useState(edit === '1');
  const { data } = useApp();
  const reduced = useReducedMotion();
  const w = data.workouts.find((x) => x.id === id);
  const completed = data.workouts.filter((x) => x.status === 'finished').length;
  useEffect(() => { if (w?.status === 'finished' && !edit) void maybeAskForReview(completed); }, []); // eslint-disable-line react-hooks/exhaustive-deps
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
      <Screen title="Edit session" subtitle={`${kindLabel[w.kind]} · ${longDate(w.date, weekdayOf(w.date))}`}>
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

  return (
    <Screen
      title={w.completedAt ? 'Session done' : 'Session'}
      subtitle={`${kindLabel[w.kind]} · ${longDate(w.date, weekdayOf(w.date))}`}
      footer={(
        <View style={{ gap: space.xs }}>
          <Button label="Done" onPress={() => router.back()} />
          {w.completedAt ? <Button label="Edit session" kind="ghost" size="md" icon="pencil" onPress={() => setEditing(true)} /> : null}
        </View>
      )}
    >
      {/* Rare moment → small delight: the check pops in once. */}
      <Animated.View entering={(reduced ? FadeIn : FadeInDown).duration(260).easing(motion.easeOut)} style={styles.stats}>
        <Icon name="checkmark.seal.fill" size={36} color={color.success} />
        <View style={styles.stat}><T variant="title" tabular>{w.durationMin ?? '—'}</T><T variant="caption" color={color.textMuted}>MINUTES</T></View>
        <View style={styles.stat}><T variant="title" tabular>{sets.length}</T><T variant="caption" color={color.textMuted}>SETS</T></View>
      </Animated.View>
      {w.extra || w.plan.origin === 'custom' ? (
        <T variant="footnote" color={color.textMuted}>{w.plan.origin === 'custom' ? 'Your own workout' : 'Planned session'}{w.extra ? ' · extra, on top of the plan' : ''}</T>
      ) : null}
      {w.note ? <Card><T variant="footnote">{w.note}</T></Card> : null}
      {sum.prs.length > 0 ? (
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
      {next ? (
        <Card style={{ gap: 4 }}>
          <T variant="eyebrow" color={color.textMuted}>Next · {DAY_SHORT[weekdayOf(next.date)]}</T>
          <T variant="headline">{kindLabel[next.kind]}</T>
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
