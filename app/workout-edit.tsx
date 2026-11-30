// Build or edit a saved workout (My workouts). ?id= edits one; ?session= pre-fills from a logged session.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, ScrollView, TextInput, View } from 'react-native';
import type { PlannedExercise } from '../src/engine';
import { newId } from '../src/lib/ids';
import { useApp } from '../src/state/AppData';
import { Button } from '../src/ui/Button';
import { ExerciseListEditor } from '../src/ui/ExerciseListEditor';
import { haptics } from '../src/ui/haptics';
import { sessionTitle } from '../src/ui/labels';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

const NAME_MAX = 60;

export default function WorkoutEdit() {
  const params = useLocalSearchParams<{ id?: string; session?: string }>();
  const { data, actions } = useApp();
  const existing = (data.savedWorkouts ?? []).find((w) => w.id === params.id) ?? null;
  const session = params.session ? data.workouts.find((w) => w.id === params.session) ?? null : null;
  const [name, setName] = useState(existing?.name ?? (session ? sessionTitle(session.plan) : ''));
  const [list, setList] = useState<PlannedExercise[]>(() => (existing?.exercises
    ?? session?.plan.exercises.filter((e) => !e.skipped) ?? []).map((e) => ({ ...e })));
  const [saving, setSaving] = useState(false);
  if (!data.profile) return null;
  const canSave = name.trim().length > 0 && list.length > 0;

  const save = async () => {
    setSaving(true);
    const ok = await safely('save the workout', async () => {
      await actions.saveWorkout({ id: existing?.id ?? newId(), name: name.trim().slice(0, NAME_MAX), exercises: list, planUse: existing?.planUse ?? true });
      return true;
    });
    setSaving(false);
    if (ok) { haptics.commit(); router.back(); }
  };
  const remove = () => {
    if (!existing) return;
    ActionSheetIOS.showActionSheetWithOptions(
      { title: `Delete ${existing.name}?`, options: ['Cancel', 'Delete workout'], cancelButtonIndex: 0, destructiveButtonIndex: 1 },
      (i) => {
        if (i !== 1) return;
        void safely('delete the workout', async () => { await actions.deleteWorkout(existing.id); return true; }).then((ok) => { if (ok) router.back(); });
      },
    );
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>{existing ? 'Edit workout' : 'New workout'}</T>
        <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
      </View>
      <TextInput value={name} onChangeText={setName} placeholder="Name (e.g. Push day)" placeholderTextColor={color.textFaint}
        maxLength={NAME_MAX} style={styles.input} accessibilityLabel="Workout name" returnKeyType="done" />
      <ExerciseListEditor list={list} onChange={setList} />
      <Button label="Save workout" icon="checkmark" disabled={!canSave} loading={saving} onPress={() => { void save(); }} />
      {existing ? <Button label="Delete workout" kind="ghost" size="md" icon="trash" onPress={remove} /> : null}
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  input: { minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17 },
}));
