// Editable exercise list (Log a workout, My workouts): sets stepper, reps, remove, add via the picker.
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { customExercise, getExercise, type PlannedExercise } from '../engine';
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
  const patch = (i: number, p: Partial<PlannedExercise>) => onChange(list.map((e, j) => (j === i ? { ...e, ...p } : e)));
  if (!data.profile) return null;
  return (
    <>
      {list.map((e, i) => (
        <Card key={`${e.exerciseId}-${i}`} style={{ gap: space.sm }}>
          <View style={styles.exHead}>
            <T variant="headline" style={{ flex: 1 }}>{getExercise(e.exerciseId).name}</T>
            <Pressy onPress={() => onChange(list.filter((_, j) => j !== i))} accessibilityLabel={`Remove ${getExercise(e.exerciseId).name}`} style={styles.iconBtn}>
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

      <ExercisePicker visible={picker} profile={data.profile} exclude={list.map((e) => e.exerciseId)}
        onPick={(id) => { onChange([...list, customExercise(id)]); setPicker(false); }} onClose={() => setPicker(false)} />
    </>
  );
}

const styles = themed(() => ({
  exHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  reps: { width: 90, minHeight: 56, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17, textAlign: 'center' },
}));
