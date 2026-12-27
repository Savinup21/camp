// Log a workout off-plan (D14): today (live, opens the Logger) or a past day (backfill, opens the editor).
// Start blank, from a past session, from a saved workout, or from that day's plan. If the day already has a planned
// lift, ask: "This was today's lift" (replaces it; the week re-plans) or "Extra session" (plan unchanged).
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { addDays, weekdayOf, type PlannedExercise } from '../src/engine';
import { localToday } from '../src/lib/ids';
import { useApp } from '../src/state/AppData';
import { plannedOn, useStartCustomWorkout } from '../src/state/startCustom';
import { Button } from '../src/ui/Button';
import { Segmented } from '../src/ui/controls';
import { ExerciseListEditor } from '../src/ui/ExerciseListEditor';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { longDate, sessionTitle } from '../src/ui/labels';
import { Pressy } from '../src/ui/Pressy';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

type From = 'blank' | 'past' | 'saved' | 'plan';

export default function WorkoutNew() {
  const params = useLocalSearchParams<{ date?: string }>();
  const { data } = useApp();
  const today = localToday();
  const [date, setDate] = useState(params.date && params.date <= today ? params.date : today);
  const [from, setFrom] = useState<From>('blank');
  const [source, setSource] = useState<From>('blank');
  const [list, setList] = useState<PlannedExercise[]>([]);
  const { go, saving } = useStartCustomWorkout();
  const planned = useMemo(() => plannedOn(data, date, today), [data, date, today]);
  const past = data.workouts.filter((w) => w.completedAt).slice(0, 8);
  const saved = data.savedWorkouts ?? [];
  if (!data.profile) return null;

  const choose = (f: From) => {
    setFrom(f);
    if (f === 'plan' && planned) { setList(planned.exercises.map((e) => ({ ...e }))); setSource('plan'); }
    if (f === 'blank') { setList([]); setSource('blank'); }
  };
  const copy = (exercises: readonly PlannedExercise[], f: From) => {
    setList(exercises.map((e) => ({ ...e }))); setSource(f); setFrom('blank'); haptics.select();
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
      <View style={styles.head}>
        <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>Log a workout</T>
        <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
      </View>

      <View style={styles.nav}>
        <Pressy onPress={() => setDate(addDays(date, -1))} accessibilityLabel="Earlier day" style={styles.navBtn}>
          <Icon name="chevron.left" size={18} color={color.textMuted} />
        </Pressy>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T variant="headline">{date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : longDate(date, weekdayOf(date))}</T>
          {date < today ? <T variant="caption" color={color.textMuted}>Logging a past day</T> : null}
        </View>
        <Pressy onPress={() => setDate(addDays(date, 1))} disabled={date >= today} accessibilityLabel="Later day" style={[styles.navBtn, date >= today ? { opacity: 0.3 } : null]}>
          <Icon name="chevron.right" size={18} color={color.textMuted} />
        </Pressy>
      </View>

      <Segmented options={[
        { value: 'blank', label: 'Blank' }, { value: 'past', label: 'Copy past' }, { value: 'saved', label: 'Saved' },
        ...(planned ? [{ value: 'plan' as const, label: 'From plan' }] : []),
      ]} value={from} onChange={choose} />

      {from === 'past' ? (
        <View style={{ gap: space.sm }}>
          {past.length === 0 ? <T variant="footnote" color={color.textMuted}>No finished sessions yet.</T> : null}
          {past.map((w) => (
            <Pressy key={w.id} onPress={() => copy(w.plan.exercises.filter((e) => !e.skipped), 'past')}
              style={styles.row} accessibilityLabel={`Copy ${sessionTitle(w.plan)} from ${w.date}`}>
              <T variant="subhead" style={{ flex: 1 }}>{sessionTitle(w.plan)} · {longDate(w.date, weekdayOf(w.date))}</T>
              <T variant="caption" color={color.textMuted}>{w.plan.exercises.length} exercises</T>
            </Pressy>
          ))}
        </View>
      ) : null}

      {from === 'saved' ? (
        <View style={{ gap: space.sm }}>
          {saved.length === 0 ? (
            <View style={{ gap: space.sm }}>
              <T variant="footnote" color={color.textMuted}>No saved workouts yet.</T>
              <Button label="My workouts" kind="ghost" size="md" icon="list.bullet" onPress={() => router.dismissTo('/workouts')} />
            </View>
          ) : null}
          {saved.map((w) => (
            <Pressy key={w.id} onPress={() => copy(w.exercises, 'saved')} style={styles.row} accessibilityLabel={`Use ${w.name}`}>
              <T variant="subhead" style={{ flex: 1 }}>{w.name}</T>
              <T variant="caption" color={color.textMuted}>{w.exercises.length} exercises</T>
            </Pressy>
          ))}
        </View>
      ) : null}

      <ExerciseListEditor list={list} onChange={setList} />
      <Button label={date < today ? 'Save and add sets' : 'Start workout'} icon="play.fill" disabled={list.length === 0} loading={saving}
        onPress={() => go(date, list, source)} />
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface, minHeight: 48 },
}));
