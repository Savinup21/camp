// The session screen (FormX layout, 2026-12-25): every exercise on one scrolling list instead of one screen per
// exercise. Camp's rules are unchanged — planned sets / reps / RIR and suggested loads prefill each row, swaps stay
// in the slot's pattern and away from today's pain, warm-ups never count, and every set is written the moment its
// check is tapped (never lost). Before starting, the same list is a read-only preview with the warm-up.
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { customExercise, getExercise, type LoggedSet, type PlannedSession, type Profile } from '../../engine';
import { swapIn } from '../../engine/safety';
import { isLoaded } from '../../engine/select';
import { track, trackOnce } from '../../analytics/track';
import { getDb } from '../../db/client';
import { nowIso } from '../../db/driver';
import { kvDelete, kvGet, kvSet, type Workout } from '../../db/repos';
import { localToday, newId } from '../../lib/ids';
import { usePro } from '../../purchases/ProProvider';
import { useApp } from '../../state/AppData';
import { extendRest, finishEarly, parseRest, REST_KEY } from '../../state/sessionLogic';
import { boundsFor, draftFor, moveExercise, openRows, parseRow, prevSets, type DraftRow } from '../../state/sessionView';
import { Button } from '../Button';
import { Card } from '../controls';
import { ExercisePicker } from '../ExercisePicker';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { sessionTitle } from '../labels';
import { RestTimer } from '../logger/RestTimer';
import { SwapSheet } from '../logger/SwapSheet';
import { Pressy } from '../Pressy';
import { safely } from '../safely';
import { T } from '../Text';
import { color, GUTTER, radius, space, themed } from '../theme';
import { ExerciseCard } from './ExerciseCard';
import { ReorderSheet } from './ReorderSheet';
import { SessionBar } from './SessionBar';

interface Props {
  plan: PlannedSession;
  profile: Profile;
  /** Absent → preview (not started yet). */
  workout?: Workout;
  onStart?: () => void;
  starting?: boolean;
}

/** `${exerciseId}:${position}` → the athlete's edits to an open row. */
type Overrides = Record<string, Partial<DraftRow>>;

export function SessionScreen({ plan, profile, workout, onStart, starting }: Props) {
  const { data, actions } = useApp();
  const { pro } = usePro();
  const live = !!workout;
  const units = profile.units;
  const step = units === 'kg' ? 2.5 : 5;
  const sets = useMemo(() => data.logs.filter((s) => s.sessionId === plan.id), [data.logs, plan.id]);
  const doneFor = useCallback((id: string) => sets.filter((s) => s.exerciseId === id).sort((a, b) => a.setIndex - b.setIndex), [sets]);
  const [overrides, setOverrides] = useState<Overrides>({});
  const [added, setAdded] = useState<Record<string, number>>({});
  const [restEndsAt, setRestState] = useState<number | null>(null);
  const [swapAt, setSwapAt] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<LoggedSet | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (undoTimer.current) clearTimeout(undoTimer.current); }, []);
  const pain = data.checkIns.find((c) => c.date === localToday())?.pain ?? null;

  // Rest survives backgrounding and app kills (stored end time).
  useEffect(() => {
    void getDb().then((db) => kvGet(db, REST_KEY)).then((raw) => setRestState(parseRest(raw, plan.id, Date.now()))).catch(() => undefined);
  }, [plan.id]);
  const setRest = (endsAt: number | null) => {
    setRestState(endsAt);
    void getDb().then((db) => (endsAt === null ? kvDelete(db, REST_KEY) : kvSet(db, REST_KEY, JSON.stringify({ sessionId: plan.id, endsAt })))).catch(() => undefined);
  };

  const shown = plan.exercises.map((pe, i) => ({ pe, i })).filter(({ pe }) => !pe.skipped);
  const removed = plan.exercises.map((pe, i) => ({ pe, i })).filter(({ pe }) => pe.skipped);
  const rowsFor = (exerciseId: string, plannedSets: number, done: LoggedSet[]) => {
    const pe = plan.exercises.find((e) => e.exerciseId === exerciseId)!;
    const prev = prevSets(exerciseId, data.logs, plan.id, units);
    const n = live ? openRows(plannedSets, done.length, added[exerciseId] ?? 0) : plannedSets;
    return Array.from({ length: n }, (_, j) => {
      const pos = done.length + j;
      return { ...draftFor(pe, done, prev, pos, step), ...overrides[`${exerciseId}:${pos}`] };
    });
  };
  const totalPlanned = shown.reduce((n, { pe }) => n + pe.sets, 0);
  const anyOpen = shown.some(({ pe }) => rowsFor(pe.exerciseId, pe.sets, doneFor(pe.exerciseId)).length > 0);
  const remainingPlanned = shown.some(({ pe }) => doneFor(pe.exerciseId).length < pe.sets);

  /** Open rows shift down one after a log/removal at row `at`: rows before it move up a position. */
  const shiftAfter = (exerciseId: string, doneCount: number, at: number, logged: boolean) => {
    setOverrides((o) => {
      const next: Overrides = {};
      for (const [k, v] of Object.entries(o)) {
        const [id, p] = [k.slice(0, k.lastIndexOf(':')), Number(k.slice(k.lastIndexOf(':') + 1))];
        if (id !== exerciseId) { next[k] = v; continue; }
        const j = p - doneCount;
        if (j === at) continue;
        // Logging adds a done set: earlier rows' positions move up one; later rows keep theirs. Removal: the reverse.
        const np = logged ? (j < at ? p + 1 : p) : (j > at ? p - 1 : p);
        next[`${id}:${np}`] = v;
      }
      return next;
    });
  };

  const log = async (exIndex: number, row: number) => {
    const pe = plan.exercises[exIndex];
    const ex = getExercise(pe.exerciseId);
    const done = doneFor(pe.exerciseId);
    const draft = rowsFor(pe.exerciseId, pe.sets, done)[row];
    const loaded = isLoaded(ex);
    const showRir = ex.type !== 'power' && ex.pattern !== 'mobility';
    const parsed = parseRow(draft, boundsFor(pe), loaded);
    if ('error' in parsed) { haptics.warning(); Alert.alert('Check that set', parsed.error); return; }
    const set: LoggedSet = {
      id: newId(), sessionId: plan.id, exerciseId: pe.exerciseId, setIndex: done.length, reps: parsed.reps,
      ...(loaded ? { load: parsed.load ?? 0 } : {}), ...(showRir ? { rir: draft.rir } : {}),
      ...(draft.kind ? { kind: draft.kind } : {}), completedAt: nowIso(),
    };
    const ok = await safely('save that set', async () => { await actions.logSet(set); return true; });
    if (!ok) return;
    haptics.setLogged(); // after the write: the tick means "saved"
    shiftAfter(pe.exerciseId, done.length, row, true);
    if (done.length >= pe.sets) setAdded((a) => ({ ...a, [pe.exerciseId]: Math.max(0, (a[pe.exerciseId] ?? 0) - 1) }));
    // Rows still open anywhere after this one → rest. The last set of the session doesn't start a timer.
    const more = shown.reduce((n, { pe: e }) => n + rowsFor(e.exerciseId, e.sets, doneFor(e.exerciseId)).length, 0) - 1 > 0;
    setRest(more && pe.restSec > 0 && draft.kind !== 'warmup' ? Date.now() + pe.restSec * 1000 : null);
  };

  const editLogged = (s: LoggedSet) => { void safely('save that change', () => actions.logSet(s)); };
  const deleteLogged = async (s: LoggedSet) => {
    const ok = await safely('delete that set', async () => { await actions.deleteSet(s.id); return true; });
    if (!ok) return;
    haptics.undo();
    track('set_undone');
    setUndo(s);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), 5000);
  };

  const savePlan = (next: PlannedSession, what: string) => safely(what, async () => { await actions.saveWorkoutPlan(plan.id, next); return true; });

  const addExercise = async (id: string) => {
    setAddOpen(false);
    if (await savePlan({ ...plan, exercises: [...plan.exercises, customExercise(id)] }, 'add the exercise')) haptics.select();
  };
  const swap = async (id: string) => {
    if (swapAt === null) return;
    const from = getExercise(plan.exercises[swapAt].exerciseId);
    const next = { ...plan, exercises: plan.exercises.map((e, i) => (i === swapAt ? swapIn(e, getExercise(id), from, true) : e)) };
    setSwapAt(null);
    if (await savePlan(next, 'swap the exercise')) track('exercise_swapped', { from: from.id, to: id });
  };
  const remove = (i: number) => {
    const pe = plan.exercises[i];
    const n = doneFor(pe.exerciseId).length;
    const go = () => { void savePlan({ ...plan, exercises: plan.exercises.map((e, k) => (k === i ? { ...e, skipped: true } : e)) }, 'remove the exercise'); };
    Alert.alert(`Remove ${getExercise(pe.exerciseId).name}?`, n > 0 ? `The ${n} set${n === 1 ? '' : 's'} you logged stay.` : 'You can bring it back at the bottom of the list.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: go },
    ]);
  };
  const bringBack = (i: number) => { void savePlan({ ...plan, exercises: plan.exercises.map((e, k) => (k === i ? { ...e, skipped: false } : e)) }, 'bring it back'); };
  const reorder = async (from: number, to: number) => { if (await savePlan(moveExercise(plan, from, to), 'move the exercise')) haptics.select(); };

  const complete = async (final: PlannedSession) => {
    setBusy(true);
    setRest(null);
    if (final !== plan && !(await savePlan(final, 'save the session'))) { setBusy(false); return; }
    const w = await safely('finish the session', () => actions.finishWorkout(plan.id));
    if (!w) { setBusy(false); return; }
    track('session_completed', { kind: plan.kind, phase: plan.phase, durationMin: w.durationMin ?? null, setsLogged: w.setsLogged });
    trackOnce('first_workout_completed', { kind: plan.kind, setsLogged: w.setsLogged });
    haptics.sessionDone();
    router.replace({ pathname: '/summary/[id]', params: { id: plan.id, fresh: '1' } });
  };
  const finish = () => {
    if (sets.length === 0) {
      Alert.alert('Nothing logged yet', 'Log a set first, or close and come back to it — the session stays open.', [
        { text: 'OK', style: 'cancel' },
        { text: 'Mark as done', onPress: () => void complete(finishEarly(plan, sets)) },
      ]);
      return;
    }
    if (!remainingPlanned) { void complete(plan); return; }
    Alert.alert('Finish early?', 'Exercises you haven’t started are marked skipped. Only the sets you logged count toward progress.', [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Finish', onPress: () => void complete(finishEarly(plan, sets)) },
    ]);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      {live ? (
        <SessionBar title={sessionTitle(plan)} startedAt={workout.startedAt} sets={sets} units={units} planned={totalPlanned}
          onClose={() => router.back()} onFinish={finish} busy={busy} />
      ) : (
        <View style={styles.previewTop}>
          <Pressy onPress={() => router.back()} accessibilityLabel="Close" style={styles.iconBtn}>
            <Icon name="xmark" size={18} color={color.textMuted} />
          </Pressy>
          <View style={{ flex: 1 }}>
            <T variant="title3" numberOfLines={1}>{sessionTitle(plan)}</T>
            <T variant="footnote" color={color.textMuted}>{shown.length} exercise{shown.length === 1 ? '' : 's'} · {totalPlanned} sets</T>
          </View>
        </View>
      )}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          {!live && plan.warmup.items.length > 0 ? (
            <Card style={{ gap: space.sm }}>
              <T variant="eyebrow" color={color.textMuted}>Warm-up · {plan.warmup.minutes} min</T>
              {plan.warmup.items.map((w) => <T key={w} variant="subhead">• {w}</T>)}
            </Card>
          ) : null}
          {shown.length === 0 ? (
            <View style={styles.empty}>
              <Icon name="figure.cooldown" size={32} color={color.textMuted} />
              <T variant="headline" center>Nothing to lift in this session</T>
              <T variant="footnote" color={color.textMuted} center>Everything was taken out or removed. Add an exercise, or finish — rest counts too.</T>
            </View>
          ) : null}
          {shown.map(({ pe, i }, k) => {
            const done = doneFor(pe.exerciseId);
            return (
              <ExerciseCard key={`${pe.exerciseId}-${i}`} pe={pe} index={k} units={units} done={done} readOnly={!live}
                prev={prevSets(pe.exerciseId, data.logs, plan.id, units)} drafts={rowsFor(pe.exerciseId, pe.sets, done)}
                onDraft={(row, patch) => setOverrides((o) => ({ ...o, [`${pe.exerciseId}:${done.length + row}`]: { ...o[`${pe.exerciseId}:${done.length + row}`], ...patch } }))}
                onLog={(row) => void log(i, row)}
                onEditLogged={editLogged} onDeleteLogged={(s) => void deleteLogged(s)}
                onAddSet={() => { haptics.select(); setAdded((a) => ({ ...a, [pe.exerciseId]: (a[pe.exerciseId] ?? 0) + 1 })); }}
                onRemoveRow={(row) => { shiftAfter(pe.exerciseId, done.length, row, false); setAdded((a) => ({ ...a, [pe.exerciseId]: Math.max(0, (a[pe.exerciseId] ?? 0) - 1) })); }}
                onSwap={() => setSwapAt(i)} onRemove={() => remove(i)} onReorder={() => setReorderOpen(true)} />
            );
          })}
          {live ? (
            <View style={styles.listActions}>
              <Button label="Add exercise" kind="secondary" size="md" icon="plus" onPress={() => setAddOpen(true)} />
              {shown.length > 1 ? <Button label="Reorder" kind="ghost" size="md" icon="arrow.up.arrow.down" onPress={() => setReorderOpen(true)} /> : null}
            </View>
          ) : null}
          {live && removed.length > 0 ? (
            <View style={{ gap: space.xs }}>
              <T variant="eyebrow" color={color.textFaint}>Removed</T>
              {removed.map(({ pe, i }) => (
                <View key={`rm-${pe.exerciseId}-${i}`} style={styles.removedRow}>
                  <T variant="subhead" color={color.textMuted} style={{ flex: 1 }}>{getExercise(pe.exerciseId).name}</T>
                  <Button label="Bring back" kind="ghost" size="md" onPress={() => bringBack(i)} />
                </View>
              ))}
            </View>
          ) : null}
          {live && !anyOpen && shown.length > 0 ? <T variant="callout" color={color.success} center>All sets done. Nice work.</T> : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {live && (restEndsAt || undo) ? (
        <View style={styles.floating} pointerEvents="box-none">
          {undo ? (
            <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.undoBar}>
              <T variant="subhead" style={{ flex: 1 }}>Set deleted</T>
              <Button label="Undo" kind="ghost" size="md" onPress={() => {
                const s = undo; setUndo(null);
                void safely('bring that set back', () => actions.restoreSet(s.id));
              }} />
            </Animated.View>
          ) : null}
          {restEndsAt ? (
            <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.restWrap}>
              <RestTimer endsAt={restEndsAt} onAdd={() => setRest(extendRest(restEndsAt, Date.now()))} onSkip={() => setRest(null)} />
            </Animated.View>
          ) : null}
        </View>
      ) : null}

      {!live ? (
        <View style={styles.footer}>
          <Button label="Start session" icon="play.fill" onPress={onStart ?? (() => undefined)} loading={starting} />
        </View>
      ) : null}

      <ExercisePicker visible={addOpen} profile={profile} exclude={plan.exercises.map((e) => e.exerciseId)} onPick={(id) => void addExercise(id)} onClose={() => setAddOpen(false)} />
      <SwapSheet visible={swapAt !== null} exerciseId={plan.exercises[swapAt ?? 0]?.exerciseId ?? plan.exercises[0]?.exerciseId ?? ''} profile={profile}
        {...(pro ? { never: profile.never ?? [], onNever: (id: string) => { void safely('update your Never list', () => actions.setExercisePref(id, 'never')); } } : {})}
        exclude={plan.exercises.map((e) => e.exerciseId)} avoidRegions={pain ? [pain.region] : []} onPick={(id) => void swap(id)} onClose={() => setSwapAt(null)} />
      <ReorderSheet visible={reorderOpen} items={shown.map(({ pe, i }) => ({ index: i, name: getExercise(pe.exerciseId).name, sets: pe.sets }))}
        onMove={(from, to) => void reorder(from, to)} onClose={() => setReorderOpen(false)} />
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  previewTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: GUTTER - 8, paddingTop: space.sm, paddingBottom: space.sm },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: 160, gap: space.md },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl },
  listActions: { gap: space.xs },
  removedRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm, borderRadius: radius.md, backgroundColor: color.surface },
  floating: { position: 'absolute', left: space.md, right: space.md, bottom: space.xl, gap: space.sm },
  restWrap: { borderRadius: radius.md, borderWidth: 1, borderColor: color.borderStrong, overflow: 'hidden' },
  undoBar: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, borderWidth: 1, borderColor: color.borderStrong },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.sm },
}));
