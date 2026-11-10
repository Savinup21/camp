// Log cardio (D12, FormX's cardio log): type, minutes, intensity → MET estimate, or your own calories.
// Burned calories are added to that day's nutrition budget.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { track } from '../src/analytics/track';
import { nowIso } from '../src/db/driver';
import { localToday, newId } from '../src/lib/ids';
import { applyOverrides, mentionsWeightCut, startOfWeek, WEIGHT_CUT_MESSAGE, weekdayOf } from '../src/engine';
import { CARDIO_LABEL, cardioKcal, cardioOrder, INTENSITY_FROM_SCHEDULE, SPORT_CARDIO, type CardioIntensity, type CardioType } from '../src/nutrition/goals';
import { useApp } from '../src/state/AppData';
import { Button } from '../src/ui/Button';
import { Card, Chip, Segmented, Stepper } from '../src/ui/controls';
import { haptic } from '../src/ui/haptics';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space } from '../src/ui/theme';


export default function CardioLog() {
  const params = useLocalSearchParams<{ date?: string; sportSessionId?: string; id?: string }>();
  const { data, actions } = useApp();
  // Edit mode: an existing training log (History → Edit). Same screen, same id, prefilled.
  const editing = params.id ? data.cardio.find((c) => c.id === params.id) : undefined;
  const date = editing?.date ?? params.date ?? localToday();
  const sportSessionId = editing?.sportSessionId ?? params.sportSessionId;
  const sport = data.profile?.sport;
  const types = cardioOrder(sport);
  // Training on the schedule that day → prefill the athlete's sport and its intensity.
  const scheduled = applyOverrides(data.sport, data.overrides, startOfWeek(date)).filter((s) => s.weekday === weekdayOf(date));
  // Opened from a specific scheduled session (Week tab) → that one; else the hardest session that day.
  const hardest = scheduled.find((s) => s.id === sportSessionId) ?? scheduled.find((s) => s.intensity === 'hard') ?? scheduled[0];
  const [type, setType] = useState<CardioType>(editing?.type ?? (hardest && sport && SPORT_CARDIO[sport] ? SPORT_CARDIO[sport] : types[0]));
  const [byRounds, setByRounds] = useState(!!editing?.rounds);
  const [rounds, setRounds] = useState(editing?.rounds ?? 6);
  const [roundMin, setRoundMin] = useState(editing?.roundMin ?? 3);
  const [mins, setMins] = useState(editing ? Math.round(editing.durationMin) : hardest ? 60 : 30);
  const minutes = byRounds ? rounds * roundMin : mins;
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [burn, setBurn] = useState(editing?.burn ?? true);
  const [intensity, setIntensity] = useState<CardioIntensity>(editing?.intensity ?? (hardest ? INTENSITY_FROM_SCHEDULE[hardest.intensity] : 'moderate'));
  const [name, setName] = useState(editing?.customName ?? '');
  const [manual, setManual] = useState(editing?.manual ? String(Math.round(editing.kcal)) : '');
  const [saving, setSaving] = useState(false);
  const estimate = cardioKcal(type, minutes, intensity, data.profile?.bodyweightKg);
  const own = Number(manual);
  const ownValid = manual.trim() !== '' && Number.isFinite(own) && own >= 1 && own <= 20000;
  const kcal = ownValid ? Math.round(own) : estimate;
  const valid = kcal !== null && (type !== 'other' || (name.trim().length > 0 && ownValid));

  const save = async () => {
    if (kcal === null) return;
    setSaving(true);
    const ok = await safely('log that cardio', async () => {
      await actions.logCardio({
        id: editing?.id ?? newId(), date, type, ...(type === 'other' ? { customName: name.trim().slice(0, 40) } : {}), durationMin: minutes,
        intensity, kcal, manual: ownValid, burn, loggedAt: editing?.loggedAt ?? nowIso(),
        ...(byRounds ? { rounds, roundMin } : {}), ...(notes.trim() ? { notes: notes.trim().slice(0, 1000) } : {}),
        ...(hardest ? { sportSessionId: hardest.id } : {}),
      });
      return true;
    });
    if (!ok) { setSaving(false); return; }
    track('training_logged', { type, byRounds, burn, edited: !!editing });
    haptic.commit();
    router.back();
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>{editing ? 'Edit training' : 'Log training'}</T>
        <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
      </View>
      <View style={styles.chips}>
        {types.map((t) => <Chip key={t} label={CARDIO_LABEL[t]} selected={type === t} onPress={() => setType(t)} />)}
      </View>
      {hardest && !editing ? <T variant="footnote" color={color.textMuted}>Prefilled from your training today — change anything.</T> : null}
      {type === 'other' ? (
        <TextInput value={name} onChangeText={setName} placeholder="What was it? (e.g. pad work)" placeholderTextColor={color.textFaint}
          maxLength={40} style={styles.input} accessibilityLabel="Activity name" />
      ) : null}
      <Segmented options={[{ value: 'min', label: 'Minutes' }, { value: 'rounds', label: 'Rounds' }] as const}
        value={byRounds ? 'rounds' : 'min'} onChange={(v) => setByRounds(v === 'rounds')} />
      {byRounds ? (
        <>
          <Stepper label="rounds" value={rounds} step={1} min={1} max={60} onChange={setRounds} />
          <Stepper label="min per round" value={roundMin} step={1} min={1} max={10} onChange={setRoundMin} />
          <T variant="footnote" color={color.textMuted} tabular>{minutes} min of work</T>
        </>
      ) : <Stepper label="minutes" value={mins} step={5} min={5} max={600} onChange={setMins} />}
      <Segmented options={[{ value: 'light', label: 'Light' }, { value: 'moderate', label: 'Moderate' }, { value: 'vigorous', label: 'Hard' }] as const}
        value={intensity} onChange={setIntensity} />
      <View style={styles.field}>
        <T variant="subhead" style={{ flex: 1 }}>{type === 'other' ? 'Calories burned' : 'Your own number (optional)'}</T>
        <TextInput value={manual} onChangeText={setManual} keyboardType="number-pad" placeholder={estimate !== null ? `≈ ${estimate}` : '—'}
          placeholderTextColor={color.textFaint} style={[styles.input, styles.num]} accessibilityLabel="Calories burned" />
      </View>
      <Card style={{ gap: 2 }}>
        <T variant="headline" tabular>{kcal !== null ? `${kcal} kcal` : 'Enter your calories'}</T>
        <T variant="caption" color={color.textMuted}>
          {ownValid ? 'Your number.' : estimate !== null ? 'Estimate from activity, time, intensity and your body weight.' : 'No estimate for custom activities.'}
        </T>
      </Card>
      <TextInput value={notes} onChangeText={setNotes} placeholder="Notes (optional) — e.g. 6 hard rounds, sharp jab" placeholderTextColor={color.textFaint}
        multiline maxLength={1000} style={[styles.input, { minHeight: 72, paddingTop: space.sm }]} accessibilityLabel="Notes" />
      {mentionsWeightCut(notes) ? <T variant="footnote" color={color.warning}>{WEIGHT_CUT_MESSAGE}</T> : null}
      <View style={styles.field}>
        <T variant="subhead" style={{ flex: 1 }}>Count calories toward nutrition</T>
        <Switch value={burn} onValueChange={setBurn} accessibilityLabel="Count calories toward nutrition" />
      </View>
      <Button label={editing ? 'Save changes' : 'Log it'} icon="checkmark" disabled={!valid} loading={saving} onPress={save} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  field: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: { minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17 },
  num: { width: 110, textAlign: 'right' },
});
