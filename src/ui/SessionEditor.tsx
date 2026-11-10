// Edit a logged session (D14): fix reps / load, add or remove sets (undo), add an exercise, duration, note.
// The athlete may edit their own history; the plan engine still never rewrites it. Every change saves at once.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { track } from '../analytics/track';
import type { Workout } from '../db/repos';
import { addDays, customExercise, getExercise, mentionsWeightCut, weekdayOf, WEIGHT_CUT_MESSAGE, type LoggedSet, type Profile } from '../engine';
import { longDate } from './labels';
import { isLoaded } from '../engine/select';
import { localToday, newId } from '../lib/ids';
import { useApp } from '../state/AppData';
import { Button } from './Button';
import { Card, Stepper } from './controls';
import { haptic } from './haptics';
import { Icon } from './Icon';
import { ExercisePicker } from './ExercisePicker';
import { Pressy } from './Pressy';
import { safely } from './safely';
import { T } from './Text';
import { color, radius, space } from './theme';

export function SessionEditor({ w, profile, onDone }: { w: Workout; profile: Profile; onDone: () => void }) {
  const { data, actions } = useApp();
  const sets = data.logs.filter((s) => s.sessionId === w.id);
  const [picker, setPicker] = useState(false);
  const [removed, setRemoved] = useState<LoggedSet | null>(null);
  const [note, setNote] = useState(w.note ?? '');
  const tracked = useRef(false);
  const step = profile.units === 'kg' ? 2.5 : 5;

  const changed = async (fn: () => Promise<void>) => {
    const ok = await safely('save that change', async () => { await fn(); await actions.editRun(w.id, {}); return true; });
    if (ok && !tracked.current) { tracked.current = true; track('session_edited', { kind: w.kind }); }
  };
  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), 5000);
    return () => clearTimeout(t);
  }, [removed]);

  const addSet = (exerciseId: string) => {
    const mine = sets.filter((s) => s.exerciseId === exerciseId).sort((a, b) => a.setIndex - b.setIndex);
    const last = mine[mine.length - 1];
    const ex = getExercise(exerciseId);
    const set: LoggedSet = {
      id: newId(), sessionId: w.id, exerciseId, setIndex: (last?.setIndex ?? -1) + 1, reps: last?.reps ?? 8,
      ...(isLoaded(ex) ? { load: last?.load ?? 0 } : {}), completedAt: w.completedAt ?? w.startedAt,
    };
    void changed(() => actions.logSet(set));
  };
  const addExercise = (id: string) => {
    setPicker(false);
    void changed(async () => {
      await actions.saveWorkoutPlan(w.id, { ...w.plan, exercises: [...w.plan.exercises, customExercise(id)] });
    });
    addSet(id);
  };

  return (
    <View style={{ gap: space.lg }}>
      {w.plan.exercises.map((pe) => {
        const ex = getExercise(pe.exerciseId);
        const mine = sets.filter((s) => s.exerciseId === pe.exerciseId).sort((a, b) => a.setIndex - b.setIndex);
        return (
          <Card key={pe.exerciseId} style={{ gap: space.sm }}>
            <T variant="headline">{ex.name}</T>
            {mine.map((s, i) => (
              <View key={s.id} style={styles.set}>
                <T variant="footnote" color={color.textMuted} style={{ width: 44 }}>Set {i + 1}</T>
                <View style={{ flex: 1, gap: space.xs }}>
                  <Stepper label="reps" value={s.reps} step={1} min={1} max={100} onChange={(reps) => { void changed(() => actions.logSet({ ...s, reps })); }} />
                  {s.load !== undefined ? (
                    <Stepper label={profile.units} value={s.load} step={step} min={0} max={500} onChange={(load) => { void changed(() => actions.logSet({ ...s, load })); }} />
                  ) : null}
                </View>
                <Pressy onPress={() => { void changed(() => actions.deleteSet(s.id)); setRemoved(s); haptic.select(); }} accessibilityLabel={`Remove set ${i + 1}`} style={styles.icon}>
                  <Icon name="trash" size={16} color={color.textFaint} />
                </Pressy>
              </View>
            ))}
            <Button label="Add set" kind="ghost" size="md" icon="plus" onPress={() => addSet(pe.exerciseId)} />
          </Card>
        );
      })}

      {removed ? (
        <Card style={styles.undo}>
          <T variant="footnote" style={{ flex: 1 }} accessibilityLiveRegion="polite">Set removed</T>
          <Button label="Undo" kind="secondary" size="md" onPress={() => { const r = removed; setRemoved(null); void changed(() => actions.restoreSet(r.id)); }} />
        </Card>
      ) : null}

      <Button label="Add exercise" kind="secondary" icon="plus" onPress={() => setPicker(true)} />

      <Card style={{ gap: space.sm }}>
        {/* Move the session to the day it really happened (never into the future). The plan re-plans around it. */}
        <View style={styles.set}>
          <Pressy onPress={() => { void changed(() => actions.editRun(w.id, { date: addDays(w.date, -1) })); }} accessibilityLabel="Move to the day before" style={styles.icon}>
            <Icon name="chevron.left" size={16} color={color.textMuted} />
          </Pressy>
          <T variant="subhead" style={{ flex: 1, textAlign: 'center' }}>{longDate(w.date, weekdayOf(w.date))}</T>
          <Pressy onPress={() => { void changed(() => actions.editRun(w.id, { date: addDays(w.date, 1) })); }} disabled={w.date >= localToday()}
            accessibilityLabel="Move to the day after" style={[styles.icon, w.date >= localToday() ? { opacity: 0.3 } : null]}>
            <Icon name="chevron.right" size={16} color={color.textMuted} />
          </Pressy>
        </View>
        <Stepper label="minutes" value={w.durationMin ?? 60} step={5} min={5} max={300}
          onChange={(durationMin) => { void changed(() => actions.editRun(w.id, { durationMin })); }} />
        <TextInput value={note} onChangeText={setNote} onEndEditing={() => { void changed(() => actions.editRun(w.id, { note })); }}
          placeholder="Session note (optional)" placeholderTextColor={color.textFaint} multiline maxLength={1000}
          style={styles.note} accessibilityLabel="Session note" />
        {mentionsWeightCut(note) ? <T variant="footnote" color={color.warning}>{WEIGHT_CUT_MESSAGE}</T> : null}
      </Card>

      <Button label="Done editing" icon="checkmark" onPress={() => { void actions.editRun(w.id, { note }).then(onDone); }} />
      <ExercisePicker visible={picker} profile={profile} exclude={w.plan.exercises.map((e) => e.exerciseId)} onPick={addExercise} onClose={() => setPicker(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  set: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  note: { minHeight: 80, padding: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17, textAlignVertical: 'top' },
});
