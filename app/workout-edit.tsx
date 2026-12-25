// Build or edit a saved workout (My workouts). ?id= edits one; ?session= pre-fills from a logged session.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, ScrollView, Switch, TextInput, View } from 'react-native';
import { recommendSplit, type PlannedExercise } from '../src/engine';
import { savedSlot, splitUses } from '../src/engine/saved';
import { newId } from '../src/lib/ids';
import { usePro } from '../src/purchases/ProProvider';
import { useApp } from '../src/state/AppData';
import { Button } from '../src/ui/Button';
import { ExerciseListEditor } from '../src/ui/ExerciseListEditor';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { sessionTitle, SPLITS } from '../src/ui/labels';
import { openPaywall } from '../src/ui/Locked';
import { Pressy } from '../src/ui/Pressy';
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
  const [planUse, setPlanUse] = useState(existing?.planUse ?? true);
  const [saving, setSaving] = useState(false);
  const { pro } = usePro();
  const p = data.profile;
  if (!p) return null;
  // Own mode is free: the plan always uses your workouts. Camp mode slotting them in is Pro.
  const own = p.planStyle === 'own';
  const canPlanUse = pro || own;
  const canSave = name.trim().length > 0 && list.length > 0;
  // "Your split (Push / Pull / Legs) never uses Full body." The workout can still be started by hand.
  const slot = list.length > 0 ? savedSlot({ id: '', name: '', exercises: list, planUse: true }) : null;
  const split = p.split ?? recommendSplit(p.goal ?? 'all_round', p.liftingDaysPerWeek).split;
  const unused = slot && !splitUses(p, slot) ? `Your split (${SPLITS.find((x) => x.value === split)?.label ?? split}) never uses ${sessionTitle(slot)}.` : null;

  const save = async () => {
    setSaving(true);
    const ok = await safely('save the workout', async () => {
      await actions.saveWorkout({ id: existing?.id ?? newId(), name: name.trim().slice(0, NAME_MAX), exercises: list, planUse });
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
      {canPlanUse ? (
        <View style={styles.field}>
          <T variant="subhead" style={{ flex: 1 }}>Let the plan use this</T>
          <Switch value={planUse} onValueChange={setPlanUse} accessibilityLabel="Let the plan use this" />
        </View>
      ) : (
        <Pressy onPress={() => openPaywall('settings')} style={styles.field} accessibilityLabel="Let the plan use this, Pro">
          <T variant="subhead" style={{ flex: 1 }}>Let the plan use this</T>
          <Icon name="lock.fill" size={14} color={color.textMuted} />
          <T variant="footnote" color={color.textMuted}>Pro</T>
        </Pressy>
      )}
      <T variant="footnote" color={color.textMuted}>
        {unused ?? (own ? 'Your plan puts this on a matching lifting day. Safety changes still apply.' : pro ? 'The plan can put this in place of a matching session. Safety changes still apply.' : 'With Pro, the plan can put this in place of a matching session. Safety changes still apply.')}
      </T>
      <Button label="Save workout" icon="checkmark" disabled={!canSave} loading={saving} onPress={() => { void save(); }} />
      {existing ? <Button label="Delete workout" kind="ghost" size="md" icon="trash" onPress={remove} /> : null}
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
  input: { minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17 },
}));
