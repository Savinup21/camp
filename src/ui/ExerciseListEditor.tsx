// Editable exercise list (Log a workout, My workouts): sets stepper, reps, starting weight, remove, add via the picker.
// The weight is the athlete's own pick: it prefills the first session; after that progression takes over from what
// they actually lifted (same as Camp's sessions).
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { customExercise, getExercise, type PlannedExercise } from '../engine';
import { isLoaded } from '../engine/select';
import { useApp } from '../state/AppData';
import { Button } from './Button';
import { Card, Stepper } from './controls';
import { ExercisePicker } from './ExercisePicker';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, radius, space, themed } from './theme';

export function ExerciseListEditor({ list, onChange }: { list: PlannedExercise[]; onChange(list: PlannedExercise[]): void }) {
  const { data } = useApp();
  const [picker, setPicker] = useState(false);
  // Raw text while typing ("62." must stay on screen); the list holds the parsed number.
  const [weights, setWeights] = useState<Record<number, string>>({});
  const patch = (i: number, p: Partial<PlannedExercise>) => onChange(list.map((e, j) => (j === i ? { ...e, ...p } : e)));
  const weightText = (i: number, e: PlannedExercise) => weights[i] ?? (e.suggestedLoad !== undefined ? String(e.suggestedLoad) : '');
  if (!data.profile) return null;
  const units = data.profile.units;
  return (
    <>
      {list.map((e, i) => (
        <Card key={`${e.exerciseId}-${i}`} style={{ gap: space.sm }}>
          <View style={styles.exHead}>
            <T variant="headline" style={{ flex: 1 }}>{getExercise(e.exerciseId).name}</T>
            <Pressy onPress={() => { setWeights({}); onChange(list.filter((_, j) => j !== i)); }} accessibilityLabel={`Remove ${getExercise(e.exerciseId).name}`} style={styles.iconBtn}>
              <Icon name="trash" size={16} color={color.textFaint} />
            </Pressy>
          </View>
          <View style={styles.exHead}>
            <View style={{ flex: 1 }}><Stepper label="sets" value={e.sets} step={1} min={1} max={10} onChange={(sets) => patch(i, { sets })} /></View>
            <TextInput value={e.reps} onChangeText={(reps) => patch(i, { reps })} style={styles.reps} accessibilityLabel="Reps" maxLength={12} />
          </View>
          {isLoaded(getExercise(e.exerciseId)) ? (
            <View style={styles.exHead}>
              <T variant="subhead" color={color.textMuted} style={{ flex: 1 }}>Starting weight</T>
              <TextInput value={weightText(i, e)} placeholder="Camp picks"
                placeholderTextColor={color.textFaint} keyboardType="decimal-pad" maxLength={6}
                // The placeholder is longer than any weight: smaller type while empty so it isn't cut off.
                style={[styles.weight, weightText(i, e) === '' && styles.weightEmpty]}
                accessibilityLabel={`${getExercise(e.exerciseId).name} starting weight in ${units}`}
                onChangeText={(v) => {
                  setWeights((w) => ({ ...w, [i]: v }));
                  const n = Number(v.replace(',', '.'));
                  const { suggestedLoad: _drop, ...rest } = e;
                  onChange(list.map((x, j) => (j !== i ? x : v.trim() !== '' && Number.isFinite(n) && n > 0 && n <= 500 ? { ...rest, suggestedLoad: Math.round(n * 100) / 100 } : rest)));
                }} />
              <T variant="subhead" color={color.textMuted}>{units}</T>
            </View>
          ) : null}
        </Card>
      ))}

      <Button label="Add exercise" kind="secondary" icon="plus" onPress={() => setPicker(true)} />

      <ExercisePicker visible={picker} profile={data.profile} exclude={list.map((e) => e.exerciseId)}
        onPick={(id) => { onChange([...list, customExercise(id)]); setPicker(false); }} onClose={() => setPicker(false)} />
    </>
  );
}

const styles = themed(() => ({
  exHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  weight: { width: 90, minHeight: 44, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17, textAlign: 'center' },
  weightEmpty: { fontSize: 13 },
  reps: { width: 90, minHeight: 56, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17, textAlign: 'center' },
}));
