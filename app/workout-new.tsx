// Log a workout off-plan (D14): today (live, opens the Logger) or a past day (backfill, opens the editor).
// Start blank, from a past session, or from that day's plan. If the day already has a planned lift, ask:
// "This was today's lift" (replaces it; the week re-plans) or "Extra session" (plan unchanged).
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActionSheetIOS, ScrollView, TextInput, View } from 'react-native';
import { track } from '../src/analytics/track';
import { addDays, customExercise, customSession, getExercise, startOfWeek, weekdayOf, type PlannedExercise } from '../src/engine';
import { localToday, newId } from '../src/lib/ids';
import { useApp } from '../src/state/AppData';
import { planWeek } from '../src/state/plan';
import { Button } from '../src/ui/Button';
import { Card, Segmented, Stepper } from '../src/ui/controls';
import { ExercisePicker } from '../src/ui/ExercisePicker';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { longDate, sessionTitle } from '../src/ui/labels';
import { Pressy } from '../src/ui/Pressy';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

type From = 'blank' | 'past' | 'plan';

export default function WorkoutNew() {
  const params = useLocalSearchParams<{ date?: string }>();
  const { data, actions } = useApp();
  const today = localToday();
  const [date, setDate] = useState(params.date && params.date <= today ? params.date : today);
  const [from, setFrom] = useState<From>('blank');
  const [list, setList] = useState<PlannedExercise[]>([]);
  const [picker, setPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const week = useMemo(() => planWeek(data, startOfWeek(date), 'full', today), [data, date, today]);
  const planned = week?.sessions.find((s) => s.date === date && week.status[s.id] === 'planned') ?? null;
  const past = data.workouts.filter((w) => w.completedAt).slice(0, 8);
  if (!data.profile) return null;

  const choose = (f: From) => {
    setFrom(f);
    if (f === 'plan' && planned) setList(planned.exercises.map((e) => ({ ...e })));
    if (f === 'blank') setList([]);
  };
  const patch = (i: number, p: Partial<PlannedExercise>) => setList((l) => l.map((e, j) => (j === i ? { ...e, ...p } : e)));

  const start = async (extra: boolean) => {
    setSaving(true);
    const backfill = date < today;
    const plan = customSession(newId(), date, list, planned?.phase ?? 'general');
    const startedAt = backfill ? `${date}T12:00:00.000Z` : new Date().toISOString();
    const w = await safely('start the workout', () => actions.startWorkout(plan, { extra, startedAt }));
    if (!w) { setSaving(false); return; }
    track('workout_custom_started', { extra, backfill, from });
    haptics.commit();
    if (backfill) {
      // A past day: record it as finished (1 h by default — editable) and open the editor to add the sets.
      await safely('save the workout', () => actions.finishWorkout(w.id, `${date}T13:00:00.000Z`));
      router.replace({ pathname: '/summary/[id]', params: { id: w.id, edit: '1' } });
    } else {
      router.replace({ pathname: '/session/[id]', params: { id: w.id } });
    }
  };
  const go = () => {
    if (!planned) { void start(false); return; }
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: `${date === today ? 'Today' : 'That day'} already has ${sessionTitle(planned).toLowerCase()} planned`,
        message: 'Was this workout instead of it, or on top of it?',
        options: ['Cancel', 'This was the planned lift', 'Extra session'], cancelButtonIndex: 0,
      },
      (i) => { if (i === 1) void start(false); if (i === 2) void start(true); },
    );
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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

      <Segmented options={[{ value: 'blank', label: 'Blank' }, { value: 'past', label: 'Copy past' }, ...(planned ? [{ value: 'plan' as const, label: 'From plan' }] : [])]}
        value={from} onChange={choose} />

      {from === 'past' ? (
        <View style={{ gap: space.sm }}>
          {past.length === 0 ? <T variant="footnote" color={color.textMuted}>No finished sessions yet.</T> : null}
          {past.map((w) => (
            <Pressy key={w.id} onPress={() => { setList(w.plan.exercises.filter((e) => !e.skipped).map((e) => ({ ...e }))); setFrom('blank'); haptics.select(); }}
              style={styles.row} accessibilityLabel={`Copy ${sessionTitle(w.plan)} from ${w.date}`}>
              <T variant="subhead" style={{ flex: 1 }}>{sessionTitle(w.plan)} · {longDate(w.date, weekdayOf(w.date))}</T>
              <T variant="caption" color={color.textMuted}>{w.plan.exercises.length} exercises</T>
            </Pressy>
          ))}
        </View>
      ) : null}

      {list.map((e, i) => (
        <Card key={`${e.exerciseId}-${i}`} style={{ gap: space.sm }}>
          <View style={styles.exHead}>
            <T variant="headline" style={{ flex: 1 }}>{getExercise(e.exerciseId).name}</T>
            <Pressy onPress={() => setList((l) => l.filter((_, j) => j !== i))} accessibilityLabel={`Remove ${getExercise(e.exerciseId).name}`} style={styles.iconBtn}>
              <Icon name="trash" size={16} color={color.textFaint} />
            </Pressy>
          </View>
          <View style={styles.exHead}>
            <View style={{ flex: 1 }}><Stepper label="sets" value={e.sets} step={1} min={1} max={10} onChange={(sets) => patch(i, { sets })} /></View>
            <TextInput value={e.reps} onChangeText={(reps) => patch(i, { reps })} style={styles.reps} accessibilityLabel="Reps" maxLength={12} />
          </View>
        </Card>
      ))}

      <Button label="Add exercise" kind="secondary" icon="plus" onPress={() => setPicker(true)} />
      <Button label={date < today ? 'Save and add sets' : 'Start workout'} icon="play.fill" disabled={list.length === 0} loading={saving} onPress={go} />

      <ExercisePicker visible={picker} profile={data.profile} exclude={list.map((e) => e.exerciseId)}
        onPick={(id) => { setList((l) => [...l, customExercise(id)]); setPicker(false); }} onClose={() => setPicker(false)} />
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
  exHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  reps: { width: 90, minHeight: 56, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17, textAlign: 'center' },
}));
