// One exercise at a time. Big targets, prefilled from the plan, rest timer auto-starts after each set.
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutUp, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getExercise, loadHint, type LoggedSet, type PlannedExercise, type PlannedSession, type Profile } from '../../engine';
import { parseReps } from '../../engine/reps';
import { swapIn } from '../../engine/safety';
import { isLoaded } from '../../engine/select';
import { track } from '../../analytics/track';
import { getDb } from '../../db/client';
import { nowIso } from '../../db/driver';
import { kvDelete, kvGet, kvSet } from '../../db/repos';
import { localToday } from '../../lib/ids';
import { extendRest, finishEarly, parseRest, REST_KEY, resumeIndex } from '../../state/sessionLogic';
import { newId } from '../../lib/ids';
import { useApp } from '../../state/AppData';
import { Button } from '../Button';
import { ProgressBar, Segmented, Stepper } from '../controls';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { Pressy } from '../Pressy';
import { T } from '../Text';
import { color, GUTTER, radius, space, themed } from '../theme';
import { DURATION, EASE } from '../motion';
import { safely } from '../safely';
import { RestTimer } from './RestTimer';
import { SwapSheet } from './SwapSheet';
import { usePro } from '../../purchases/ProProvider';
import { ExercisePicker } from '../ExercisePicker';
import { customExercise } from '../../engine';

const RIR = [0, 1, 2, 3, 4].map((v) => ({ value: v, label: v === 4 ? '4+' : String(v) }));
const fmtRest = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`);

interface Draft { reps: number; load: number; rir: number }

const snap = (load: number, step: number) => Math.round(load / step) * step;

/** Prefill: what you just did → plan's suggestion → your last load ever → plan top. */
/** `step`: the weight buttons' step; a load converted from the other unit snaps to it so ± lands on plates. */
function prefill(pe: PlannedExercise, done: LoggedSet[], allLogs: LoggedSet[], step: number): Draft {
  const last = done[done.length - 1];
  const spec = parseReps(pe.reps);
  const lastEver = [...allLogs].reverse().find((s) => s.exerciseId === pe.exerciseId && s.load !== undefined);
  return {
    reps: last?.reps ?? spec.max,
    load: snap(last?.load ?? pe.suggestedLoad ?? lastEver?.load ?? 0, step),
    rir: last?.rir ?? Math.min(4, pe.targetRir),
  };
}

export function Logger({ plan, profile }: { plan: PlannedSession; profile: Profile }) {
  if (plan.exercises.length === 0) return <EmptySession id={plan.id} />;
  return <LoggerInner plan={plan} profile={profile} />;
}

/** A session with nothing in it (e.g. every exercise removed for pain). Never a dead end. */
function EmptySession({ id }: { id: string }) {
  const { actions } = useApp();
  return (
    <SafeAreaView style={[styles.root, styles.empty]} edges={['top', 'bottom']}>
      <Icon name="figure.cooldown" size={36} color={color.textMuted} />
      <T variant="title3" center>Nothing to lift today</T>
      <T variant="callout" color={color.textMuted} center>Everything in this session was taken out to protect you. Rest up — that counts.</T>
      <Button label="Back to Today" kind="secondary" onPress={() => router.back()} />
      <Button label="Mark as done" kind="ghost" size="md" onPress={async () => {
        const w = await safely('finish the session', () => actions.finishWorkout(id));
        if (w) router.back();
      }} />
    </SafeAreaView>
  );
}

function LoggerInner({ plan, profile }: { plan: PlannedSession; profile: Profile }) {
  const { data, actions } = useApp();
  const { pro } = usePro();
  const sets = useMemo(() => data.logs.filter((s) => s.sessionId === plan.id), [data.logs, plan.id]);
  const doneFor = (pe: PlannedExercise) => sets.filter((s) => s.exerciseId === pe.exerciseId).sort((a, b) => a.setIndex - b.setIndex);
  // Crash / force-quit resume: reopen on the first unfinished exercise, with any running rest timer.
  const [idx, setIdx] = useState(() => resumeIndex(plan, sets));
  const [restEndsAt, setRestState] = useState<number | null>(null);
  // "Log set" → a checkmark for a moment after a save (never blocks the next tap). Reduce Motion: fades only.
  const [justLogged, setJustLogged] = useState(false);
  const loggedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (loggedTimer.current) clearTimeout(loggedTimer.current); }, []);
  const reduced = useReducedMotion();
  const rowIn = (reduced ? FadeIn : FadeInDown).duration(DURATION.medium).easing(EASE.out);
  const rowOut = (reduced ? FadeOut : FadeOutUp).duration(DURATION.small);
  const rowLayout = reduced ? undefined : LinearTransition.duration(DURATION.medium).easing(EASE.out);
  useEffect(() => {
    void getDb().then((db) => kvGet(db, REST_KEY)).then((raw) => setRestState(parseRest(raw, plan.id, Date.now()))).catch(() => undefined);
  }, [plan.id]);
  const setRestEndsAt = (endsAt: number | null) => {
    setRestState(endsAt);
    void getDb().then((db) => (endsAt === null ? kvDelete(db, REST_KEY) : kvSet(db, REST_KEY, JSON.stringify({ sessionId: plan.id, endsAt })))).catch(() => undefined);
  };
  // Today's pain region (mild) keeps swaps away from it.
  const pain = data.checkIns.find((c) => c.date === localToday())?.pain ?? null;
  const [swapOpen, setSwapOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const pe = plan.exercises[idx];
  const ex = getExercise(pe.exerciseId);
  const done = doneFor(pe);
  const spec = parseReps(pe.reps);
  const step = profile.units === 'kg' ? 2.5 : 5;
  const [draft, setDraft] = useState<Draft>(() => prefill(pe, done, data.logs, step));
  useEffect(() => { setDraft(prefill(pe, done, data.logs, step)); }, [idx, pe.exerciseId, done.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const showLoad = isLoaded(ex);
  const showRir = ex.type !== 'power' && ex.pattern !== 'mobility';
  const allDone = done.length >= pe.sets;
  const isLast = idx === plan.exercises.length - 1;
  const hint = loadHint(pe);
  const totalSets = plan.exercises.reduce((n, e) => n + e.sets, 0);
  const progress = Math.min(1, sets.length / Math.max(1, totalSets));

  const log = async () => {
    const set: LoggedSet = {
      id: newId(), sessionId: plan.id, exerciseId: pe.exerciseId, setIndex: done.length, reps: draft.reps,
      ...(showLoad ? { load: draft.load } : {}), ...(showRir ? { rir: draft.rir } : {}), completedAt: nowIso(),
    };
    const ok = await safely('save that set', async () => { await actions.logSet(set); return true; });
    if (!ok) return;
    haptics.setLogged(); // after the write, so the tick means "saved"
    setJustLogged(true);
    if (loggedTimer.current) clearTimeout(loggedTimer.current);
    loggedTimer.current = setTimeout(() => setJustLogged(false), 700);
    const moreToCome = done.length + 1 < pe.sets || !isLast;
    setRestEndsAt(moreToCome && pe.restSec > 0 ? Date.now() + pe.restSec * 1000 : null);
  };

  const go = (to: number) => { setIdx(to); setRestEndsAt(null); };

  const remaining = plan.exercises.some((e) => !e.skipped && doneFor(e).length < e.sets);
  const finish = () => {
    if (!remaining) { void complete(plan); return; }
    Alert.alert('Finish early?', 'Exercises you haven’t started are marked skipped. Only the sets you logged count toward progress.', [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Finish', onPress: () => void complete(finishEarly(plan, sets)) },
    ]);
  };
  const complete = async (final: PlannedSession) => {
    setBusy(true);
    setRestEndsAt(null);
    if (final !== plan && !(await safely('save the session', async () => { await actions.saveWorkoutPlan(plan.id, final); return true; }))) { setBusy(false); return; }
    const w = await safely('finish the session', () => actions.finishWorkout(plan.id));
    if (!w) { setBusy(false); return; }
    track('session_completed', { kind: plan.kind, phase: plan.phase, durationMin: w.durationMin ?? null, setsLogged: w.setsLogged });
    haptics.sessionDone();
    router.replace({ pathname: '/summary/[id]', params: { id: plan.id, fresh: '1' } });
  };

  // D14: add any exercise mid-session (planned or off-plan). Progression picks the sets up by exercise id.
  const addExercise = async (id: string) => {
    setAddOpen(false);
    const next = { ...plan, exercises: [...plan.exercises, customExercise(id)] };
    const ok = await safely('add the exercise', async () => { await actions.saveWorkoutPlan(plan.id, next); return true; });
    if (ok) { haptics.select(); go(next.exercises.length - 1); }
  };

  const swap = async (id: string) => {
    // Swapping keeps the slot's sets / reps / RIR (§3.3).
    const next = { ...plan, exercises: plan.exercises.map((e, i) => (i === idx ? swapIn(e, getExercise(id), ex, true) : e)) };
    setSwapOpen(false);
    await safely('swap the exercise', () => actions.saveWorkoutPlan(plan.id, next));
    track('exercise_swapped', { from: ex.id, to: id });
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressy onPress={() => router.back()} accessibilityLabel="Close. Progress is saved" style={styles.iconBtn}>
          <Icon name="xmark" size={18} color={color.textMuted} />
        </Pressy>
        <View style={{ flex: 1 }}><ProgressBar progress={progress} /></View>
        <T variant="footnote" color={color.textMuted} tabular>{idx + 1} / {plan.exercises.length}</T>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ gap: space.xs }}>
          <T variant="title" accessibilityRole="header">{ex.name}</T>
          <T variant="callout" color={color.textMuted} tabular>
            {pe.sets} × {pe.reps}{showRir ? ` · ${pe.targetRir} in the tank` : ''} · rest {fmtRest(pe.restSec)}
          </T>
          {pe.suggestedLoad !== undefined ? (
            <T variant="callout" color={color.accent}>Try {pe.suggestedLoad} {profile.units}</T>
          ) : hint ? <T variant="callout" color={color.accent}>{hint}</T> : null}
          {pe.notes ? <T variant="footnote" color={color.textMuted}>{pe.notes}</T> : null}
        </View>

        <View style={styles.cues}>
          {ex.cues.map((c) => <T key={c} variant="subhead" color={color.textMuted}>• {c}</T>)}
        </View>

        {done.length > 0 ? (
          <Animated.View style={styles.doneList} layout={rowLayout}>
            {done.map((s, i) => (
              <Animated.View key={s.id} style={styles.doneRow} entering={rowIn} exiting={rowOut} layout={rowLayout}>
                <Icon name="checkmark.circle.fill" size={18} color={color.success} />
                <T variant="subhead" tabular style={{ flex: 1 }}>
                  Set {i + 1} · {s.reps}{spec.unit === 'sec' ? 's' : ''}{s.load !== undefined ? ` × ${s.load} ${profile.units}` : ''}{s.rir !== undefined ? ` · RIR ${s.rir === 4 ? '4+' : s.rir}` : ''}
                </T>
                {i === done.length - 1 ? (
                  <Pressy onPress={() => {
                    haptics.undo();
                    // Undo reverses the whole step: the row leaves and its rest timer goes with it.
                    void safely('undo that set', async () => { await actions.deleteSet(s.id); setRestEndsAt(null); track('set_undone'); return true; });
                  }} accessibilityLabel="Undo last set" style={styles.undo}>
                    <T variant="footnote" color={color.textMuted}>Undo</T>
                  </Pressy>
                ) : null}
              </Animated.View>
            ))}
          </Animated.View>
        ) : null}

        {restEndsAt ? (
          <Animated.View entering={rowIn} exiting={rowOut} layout={rowLayout}>
            <RestTimer endsAt={restEndsAt} onAdd={() => setRestEndsAt(extendRest(restEndsAt, Date.now()))} onSkip={() => setRestEndsAt(null)} />
          </Animated.View>
        ) : null}

        {!allDone ? (
          <View style={{ gap: space.md }}>
            <T variant="eyebrow" color={color.textMuted}>Set {done.length + 1} of {pe.sets}</T>
            <Stepper label={spec.unit === 'sec' ? 'seconds' : spec.perSide ? 'reps per side' : 'reps'} value={draft.reps}
              step={spec.unit === 'sec' ? 5 : 1} min={spec.unit === 'sec' ? 5 : 1} max={spec.unit === 'sec' ? 300 : 50}
              onChange={(reps) => setDraft((d) => ({ ...d, reps }))} />
            {showLoad ? (
              <Stepper label={profile.units} value={draft.load} step={step} min={0} max={500}
                onChange={(load) => setDraft((d) => ({ ...d, load }))} />
            ) : null}
            {showRir ? (
              <View style={{ gap: space.sm }}>
                <T variant="footnote" color={color.textMuted}>Reps left in the tank</T>
                <Segmented options={RIR} value={draft.rir} onChange={(rir) => setDraft((d) => ({ ...d, rir }))} size="lg" />
              </View>
            ) : null}
          </View>
        ) : (
          <T variant="callout" color={color.success}>All sets done. Nice work.</T>
        )}
        <Button label="Add exercise" kind="ghost" size="md" icon="plus" onPress={() => setAddOpen(true)} />
      </ScrollView>

      <View style={styles.footer}>
        {!allDone ? (
          <Button label={justLogged ? 'Logged' : `Log set ${done.length + 1}`} icon={justLogged ? 'checkmark' : undefined} onPress={log} />
        ) : isLast ? (
          <Button label="Finish session" icon="checkmark" onPress={finish} loading={busy} />
        ) : (
          <Button label="Next exercise" icon="arrow.right" onPress={() => go(idx + 1)} />
        )}
        <View style={styles.secondary}>
          <Button label="Back" kind="ghost" icon="chevron.left" disabled={idx === 0} onPress={() => go(idx - 1)} />
          <Button label="Swap" kind="ghost" icon="arrow.triangle.2.circlepath" onPress={() => setSwapOpen(true)} />
          {allDone ? null : isLast ? (
            <Button label="Finish" kind="ghost" onPress={finish} disabled={sets.length === 0 || busy} />
          ) : (
            <Button label="Next" kind="ghost" icon="chevron.right" onPress={() => go(idx + 1)} />
          )}
        </View>
      </View>

      <ExercisePicker visible={addOpen} profile={profile} exclude={plan.exercises.map((e) => e.exerciseId)} onPick={addExercise} onClose={() => setAddOpen(false)} />
      <SwapSheet visible={swapOpen} exerciseId={pe.exerciseId} profile={profile}
        {...(pro ? { never: profile.never ?? [], onNever: (id: string) => { void safely('update your Never list', () => actions.setExercisePref(id, 'never')); } } : {})}
        exclude={plan.exercises.map((e) => e.exerciseId)} avoidRegions={pain ? [pain.region] : []} onPick={swap} onClose={() => setSwapOpen(false)} />
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: GUTTER - 8, paddingTop: space.sm },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  cues: { gap: 4, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface },
  doneList: { gap: space.sm },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32 },
  undo: { paddingHorizontal: space.md, minHeight: 32, justifyContent: 'center' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: GUTTER },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.sm, gap: space.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
  secondary: { flexDirection: 'row', justifyContent: 'space-between' },
}));
