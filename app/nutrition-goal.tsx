// Nutrition goal (D12, FormX's goal setup in one Camp-style sheet): goal, body stats, activity, optional
// target weight + timeline, optional "I know my numbers". Shows the resulting targets live.
import { useSport } from '../src/ui/useSport';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { fromKg, inCutLock, toKg } from '../src/nutrition/day';
import { localToday } from '../src/lib/ids';
import { ACTIVITY_LABEL, cmToFtIn, ftInToCm, GOAL_LABEL, goalTargets, type ActivityLevel, type GoalLabel, type NutritionGoal, type Sex } from '../src/nutrition/goals';
import { useApp } from '../src/state/AppData';
import { Button } from '../src/ui/Button';
import { Card, Segmented } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { OptionRow } from '../src/ui/OptionRow';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

const GOALS: GoalLabel[] = ['lose_fat', 'gain_muscle', 'maintain', 'recomp'];
const ACTIVITY: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active', 'very_active'];
const num = (s: string) => { const v = Number(s.replace(',', '.')); return s.trim() !== '' && Number.isFinite(v) ? v : undefined; };

export default function NutritionGoalScreen() {
  const { data, actions } = useApp();
  const { t } = useSport();
  const p = data.profile;
  const units = p?.units ?? 'kg';
  const g = data.nutritionGoal;
  const [goal, setGoal] = useState<GoalLabel>(g?.goal ?? 'maintain');
  const [sex, setSex] = useState<Sex>(g?.sex ?? 'male');
  const [age, setAge] = useState(g ? String(g.ageYears) : '');
  // Height: cm or ft/in (default follows the weight units). Always stored in cm.
  const [hUnit, setHUnit] = useState<'cm' | 'ftin'>(units === 'lb' ? 'ftin' : 'cm');
  const [height, setHeight] = useState(g ? String(g.heightCm) : '');
  const startFtIn = g ? cmToFtIn(g.heightCm) : null;
  const [feet, setFeet] = useState(startFtIn ? String(startFtIn.ft) : '');
  const [inches, setInches] = useState(startFtIn ? String(startFtIn.in) : '');
  const switchHeight = (u: 'cm' | 'ftin') => {
    if (u === hUnit) return;
    if (u === 'ftin') { const cm = num(height); if (cm !== undefined) { const fi = cmToFtIn(cm); setFeet(String(fi.ft)); setInches(String(fi.in)); } }
    else { const ft = num(feet); if (ft !== undefined) setHeight(String(ftInToCm(ft, num(inches) ?? 0))); }
    setHUnit(u);
  };
  const heightCm = hUnit === 'cm' ? num(height) : (() => {
    const ft = num(feet); const inch = num(inches) ?? 0;
    return ft !== undefined && inch >= 0 && inch < 12 ? ftInToCm(ft, inch) : undefined;
  })();
  const [activity, setActivity] = useState<ActivityLevel>(g?.activity ?? 'active');
  const [target, setTarget] = useState(g?.targetWeightKg ? String(fromKg(g.targetWeightKg, units)) : '');
  const [weeks, setWeeks] = useState(g?.timelineWeeks ? String(g.timelineWeeks) : '');
  const [kcal, setKcal] = useState(g?.customKcal ? String(g.customKcal) : '');
  const [saving, setSaving] = useState(false);

  const draft: NutritionGoal | null = useMemo(() => {
    const a = num(age); const h = heightCm;
    if (a === undefined || a < 13 || a > 100 || h === undefined || h < 100 || h > 250) return null;
    const t = num(target); const w = num(weeks); const k = num(kcal);
    const timed = (goal === 'lose_fat' || goal === 'gain_muscle') && t !== undefined && w !== undefined;
    return {
      goal, sex, ageYears: Math.round(a), heightCm: h, activity,
      ...(timed ? { targetWeightKg: toKg(t, units), timelineWeeks: Math.round(w) } : {}),
      ...(k !== undefined ? { customKcal: Math.round(k) } : {}),
    };
  }, [goal, sex, age, heightCm, activity, target, weeks, kcal, units]);
  const weight = p?.bodyweightKg;
  const cutLocked = goal === 'lose_fat' && inCutLock(data.camp, localToday());
  const preview = draft && weight ? goalTargets(draft, weight, { cutLock: cutLocked }) : null;

  const save = async (next: NutritionGoal | null) => {
    setSaving(true);
    const ok = await safely('save your goal', async () => { await actions.saveNutritionGoal(next); return true; });
    if (!ok) { setSaving(false); return; }
    haptics.commit();
    router.back();
  };
  const input = (value: string, set: (s: string) => void, label: string, unit: string) => (
    <View style={styles.field}>
      <T variant="subhead" style={{ flex: 1 }}>{label}</T>
      <TextInput value={value} onChangeText={set} keyboardType="decimal-pad" placeholder="—" placeholderTextColor={color.textFaint}
        style={styles.input} accessibilityLabel={`${label} in ${unit}`} />
      <T variant="footnote" color={color.textMuted} style={styles.unit}>{unit}</T>
    </View>
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>Nutrition goal</T>
        <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
      </View>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {GOALS.map((k) => (
          <OptionRow key={k} label={`${GOAL_LABEL[k].label} · ${GOAL_LABEL[k].delta}`} detail={GOAL_LABEL[k].detail} selected={goal === k} onPress={() => setGoal(k)} />
        ))}
      </View>
      <Segmented options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }] as const} value={sex} onChange={setSex} />
      {input(age, setAge, 'Age', 'yrs')}
      <View style={{ gap: space.sm }}>
        <View style={styles.field}>
          <T variant="subhead" style={{ flex: 1 }}>Height</T>
          <View style={{ width: 140 }}>
            <Segmented options={[{ value: 'cm', label: 'cm' }, { value: 'ftin', label: 'ft / in' }] as const} value={hUnit} onChange={switchHeight} />
          </View>
        </View>
        {hUnit === 'cm' ? input(height, setHeight, 'Height', 'cm') : (
          <View style={styles.field}>
            <View style={{ flex: 1 }} />
            <TextInput value={feet} onChangeText={setFeet} keyboardType="number-pad" placeholder="—" placeholderTextColor={color.textFaint}
              style={[styles.input, styles.short]} accessibilityLabel="Height, feet" />
            <T variant="footnote" color={color.textMuted}>ft</T>
            <TextInput value={inches} onChangeText={setInches} keyboardType="number-pad" placeholder="0" placeholderTextColor={color.textFaint}
              style={[styles.input, styles.short]} accessibilityLabel="Height, inches" />
            <T variant="footnote" color={color.textMuted}>in</T>
          </View>
        )}
      </View>
      <View style={{ gap: space.sm }}>
        <T variant="subhead">Activity outside the gym</T>
        <Segmented options={ACTIVITY.map((a) => ({ value: a, label: ACTIVITY_LABEL[a].split(' ')[0] }))} value={activity} onChange={setActivity} />
      </View>
      {goal === 'lose_fat' ? (
        <Card style={{ gap: space.xs, borderColor: color.warning }}>
          <T variant="subhead" style={{ fontWeight: '600' }}>Talk to your coach before cutting weight.</T>
          <T variant="footnote" color={color.textMuted}>
            {cutLocked
              ? t('Your {event} is under 3 weeks away, so Cut stays at the standard −300 a day. Target weight and timeline are paused until after it.')
              : t('Cut is a steady, small deficit for training. In the last 3 weeks before a {event} it stays at −300 a day.')}
          </T>
        </Card>
      ) : null}
      {goal === 'lose_fat' || goal === 'gain_muscle' ? (
        <View style={{ gap: space.sm }}>
          <T variant="footnote" color={color.textMuted}>Optional: a target weight and timeline set the daily number instead of the flat ±300.</T>
          {input(target, setTarget, 'Target weight', units)}
          {input(weeks, setWeeks, 'Timeline', 'weeks')}
        </View>
      ) : null}
      {input(kcal, setKcal, 'I know my calories', 'kcal')}

      <Card style={{ gap: space.xs }}>
        {!weight ? (
          <T variant="footnote" color={color.warning}>Add your body weight in Settings first — targets are worked out from it.</T>
        ) : preview ? (
          <>
            <T variant="headline" tabular>{preview.kcal.toLocaleString()} kcal a day</T>
            <T variant="footnote" color={color.textMuted} tabular>
              Protein {preview.proteinG} g · Carbs {preview.carbsG} g · Fat {preview.fatG} g · maintenance ≈ {preview.tdee.toLocaleString()}
            </T>
            <T variant="caption" color={color.textFaint}>Logged cardio is added on top each day.</T>
          </>
        ) : (
          <T variant="footnote" color={color.textMuted}>Enter your age (13+) and height to see your targets.</T>
        )}
      </Card>

      <Button label="Save goal" icon="checkmark" disabled={!draft || !weight} loading={saving} onPress={() => draft && save(draft)} />
      {g ? <Button label="Remove goal — use training ranges" kind="ghost" size="md" onPress={() => save(null)} /> : null}
      <T variant="caption" color={color.textFaint} center>General fitness guidance, not medical advice.</T>
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: { width: 110, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17, textAlign: 'right' },
  unit: { width: 44 },
  short: { width: 64 },
}));
