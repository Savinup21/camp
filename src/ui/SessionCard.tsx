import { StyleSheet, View } from 'react-native';
import { getExercise, PHASE_LABEL, type PlannedSession } from '../engine';
import { Card, Pill } from './controls';
import { sessionTitle } from './labels';
import { T } from './Text';
import { color, kindColor, space, themed } from './theme';

/** Compact summary of a planned session: kind, why, and the exercise list. */
export function SessionCard({ session, children }: { session: PlannedSession; children?: React.ReactNode }) {
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.head}>
        <View style={[styles.bar, { backgroundColor: kindColor[session.kind] }]} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.titleRow}>
            <T variant="title2">{sessionTitle(session)}</T>
            {session.phase !== 'general' ? <Pill label={PHASE_LABEL[session.phase]} tint={kindColor[session.kind]} /> : null}
          </View>
          <T variant="footnote" color={color.textMuted} tabular>
            {session.minutes} min · {session.exercises.length} exercise{session.exercises.length === 1 ? '' : 's'}
          </T>
        </View>
      </View>
      <T variant="callout">{session.why}</T>
      {session.notes.map((n) => (
        <T key={n} variant="footnote" color={color.textMuted}>{n}</T>
      ))}
      <View style={styles.list}>
        {session.exercises.map((e, i) => (
          <View key={`${e.exerciseId}-${i}`} style={styles.ex}>
            <T variant="subhead" style={{ flex: 1 }} numberOfLines={1}>{getExercise(e.exerciseId).name}</T>
            <T variant="subhead" color={color.textMuted} tabular>{e.sets} × {e.reps}</T>
          </View>
        ))}
      </View>
      {children}
    </Card>
  );
}

const styles = themed(() => ({
  head: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  bar: { width: 4, height: 40, borderRadius: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  list: { gap: space.sm, paddingTop: space.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
  ex: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm },
}));
