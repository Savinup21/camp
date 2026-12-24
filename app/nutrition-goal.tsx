// Nutrition goal (FormX's GoalIntakeFlow, 2026-12-23): goal → body stats → target (Cut / Build only) → your plan.
// Numbers are Camp's goal math (FormX's Mifflin–St Jeor port, D12) with Camp's rules: calorie floor, TDEE + 500
// ceiling, Cut held at −300 in the last 3 weeks before an event, "talk to your coach", no weight-cut advice.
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
import { Icon } from '../src/ui/Icon';
import { OptionRow } from '../src/ui/OptionRow';
import { Pressy } from '../src/ui/Pressy';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';
import { useSport } from '../src/ui/useSport';

const GOALS: GoalLabel[] = ['lose_fat', 'gain_muscle', 'maintain', 'recomp'];
const ACTIVITY: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active', 'very_active'];
const ACTIVITY_DETAIL: Record<ActivityLevel, string> = {
  sedentary: 'Desk job, little moving around', light: 'On your feet some of the day', moderate: 'On your feet most of the day',
  active: 'Physical job or lots of walking', very_active: 'Hard physical work all day',
};
const num = (s: string) => { const v = Number(s.replace(',', '.')); return s.trim() !== '' && Number.isFinite(v) ? v : undefined; };

type Step = 1 | 2 | 3 | 4;

export default function NutritionGoalScreen() {
  const { data, actions } = useApp();
  const { t } = useSport();
  const p = data.profile;
  const units = p?.units ?? 'kg';
  const g = data.nutritionGoal;
  const [step, setStep] = useState<Step>(1);
  const [goal, setGoal] = useState<GoalLabel>(g?.goal ?? 'maintain');
  const [sex, setSex] = useState<Sex>(g?.sex ?? 'male');
  const [age, setAge] = useState(g ? String(g.ageYears) : '');
  const [weight, setWeight] = useState(p?.bodyweightKg ? String(fromKg(p.bodyweightKg, units)) : '');
  // Height: cm or ft/in (default follows the weight units). Always stored in cm.
  const [hUnit, setHUnit] = useState<'cm' | 'ftin'>(units === 'lb' ? 'ftin' : 'cm');
  const [height, setHeight] = useState(g ? String(g.heightCm) : '');
  const startFtIn = g ? cmToFtIn(g.heightCm) : null;
  const [feet, setFeet] = useState(startFtIn ? String(startFtIn.ft) : '');
  const [inches, setInches] = useState(startFtIn ? String(startFtIn.in) : '');
  const [activity, setActivity] = useState<ActivityLevel>(g?.activity ?? 'active');
  const [target, setTarget] = useState(g?.targetWeightKg ? String(fromKg(g.targetWeightKg, units)) : '');
  const [weeks, setWeeks] = useState(g?.timelineWeeks ? String(g.timelineWeeks) : '');
  const [own, setOwn] = useState(!!g?.customKcal);
  const [kcal, setKcal] = useState(g?.customKcal ? String(g.customKcal) : '');
  const [prot, setProt] = useState(g?.customProteinG ? String(g.customProteinG) : '');
  const [carb, setCarb] = useState(g?.customCarbsG ? String(g.customCarbsG) : '');
  const [fat, setFat] = useState(g?.customFatG ? String(g.customFatG) : '');
  const [saving, setSaving] = useState(false);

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
  const weightKg = (() => { const w = num(weight); return w !== undefined && toKg(w, units) >= 30 && toKg(w, units) <= 250 ? toKg(w, units) : undefined; })();
  const ageOk = (() => { const a = num(age); return a !== undefined && a >= 13 && a <= 100; })();
  const statsOk = ageOk && heightCm !== undefined && heightCm >= 100 && heightCm <= 250 && weightKg !== undefined;
  const timed = goal === 'lose_fat' || goal === 'gain_muscle';
  const cutLocked = goal === 'lose_fat' && inCutLock(data.camp, localToday());

  const draft: NutritionGoal | null = useMemo(() => {
    if (!statsOk) return null;
    const tw = num(target); const w = num(weeks);
    const withTimeline = timed && !cutLocked && tw !== undefined && w !== undefined;
    const k = own ? num(kcal) : undefined;
    return {
      goal, sex, ageYears: Math.round(num(age)!), heightCm: heightCm!, activity,
      ...(withTimeline ? { targetWeightKg: toKg(tw, units), timelineWeeks: Math.round(w) } : {}),
      ...(k !== undefined ? { customKcal: Math.round(k) } : {}),
      ...(own && num(prot) !== undefined ? { customProteinG: Math.round(num(prot)!) } : {}),
      ...(own && num(carb) !== undefined ? { customCarbsG: Math.round(num(carb)!) } : {}),
      ...(own && num(fat) !== undefined ? { customFatG: Math.round(num(fat)!) } : {}),
    };
  }, [statsOk, target, weeks, timed, cutLocked, own, kcal, prot, carb, fat, goal, sex, age, heightCm, activity, units]);
  const preview = draft && weightKg ? goalTargets(draft, weightKg, { cutLock: cutLocked }) : null;

  // Maintain and Recomp have no target-weight step (FormX).
  const next = () => { haptics.select(); setStep((s) => (s === 2 && !timed ? 4 : Math.min(4, s + 1)) as Step); };
  const back = () => { if (step === 1) { router.back(); return; } setStep((s) => (s === 4 && !timed ? 2 : s - 1) as Step); };

  const save = async (nextGoal: NutritionGoal | null) => {
    setSaving(true);
    const ok = await safely('save your goal', async () => {
      if (nextGoal && p && weightKg !== undefined && weightKg !== p.bodyweightKg) await actions.updateProfile({ ...p, bodyweightKg: weightKg });
      await actions.saveNutritionGoal(nextGoal);
      return true;
    });
    if (!ok) { setSaving(false); return; }
    haptics.commit();
    router.back();
  };

  const field = (value: string, set: (s: string) => void, label: string, unit: string, kb: 'decimal-pad' | 'number-pad' = 'decimal-pad') => (
    <View style={styles.field}>
      <T variant="subhead" style={{ flex: 1 }}>{label}</T>
      <TextInput value={value} onChangeText={set} keyboardType={kb} placeholder="—" placeholderTextColor={color.textFaint}
        style={styles.input} accessibilityLabel={`${label} in ${unit}`} />
      <T variant="footnote" color={color.textMuted} style={styles.unit}>{unit}</T>
    </View>
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <Pressy onPress={back} accessibilityLabel={step === 1 ? 'Cancel' : 'Back'} style={styles.round}>
          <Icon name={step === 1 ? 'xmark' : 'chevron.left'} size={15} color={color.textMuted} weight="bold" />
        </Pressy>
        <View style={styles.dots} accessible accessibilityLabel={`Step ${timed ? step : step === 4 ? 3 : step} of ${timed ? 4 : 3}`}>
          {([1, 2, 3, 4] as Step[]).filter((s) => timed || s !== 3).map((s) => <View key={s} style={[styles.dot, s === step ? styles.dotOn : null]} />)}
        </View>
        <View style={styles.round} />
      </View>

      {step === 1 ? (
        <View style={{ gap: space.lg }}>
          <View style={{ gap: 4 }}>
            <T variant="title2" accessibilityRole="header">What’s your goal?</T>
            <T variant="callout" color={color.textMuted}>Pick one — it sets your daily calorie target.</T>
          </View>
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            {GOALS.map((k) => (
              <OptionRow key={k} label={`${GOAL_LABEL[k].label} · ${GOAL_LABEL[k].delta}`} detail={GOAL_LABEL[k].detail} selected={goal === k} onPress={() => setGoal(k)} />
            ))}
          </View>
          {goal === 'lose_fat' ? (
            <Card style={{ gap: space.xs, borderColor: color.warning }}>
              <T variant="subhead" style={{ fontWeight: '600' }}>Talk to your coach before cutting weight.</T>
              <T variant="footnote" color={color.textMuted}>{t('Cut is a steady, small deficit for training. In the last 3 weeks before a {event} it stays at −300 a day.')}</T>
            </Card>
          ) : null}
          <Button label="Continue" onPress={next} />
        </View>
      ) : null}

      {step === 2 ? (
        <View style={{ gap: space.lg }}>
          <View style={{ gap: 4 }}>
            <T variant="title2" accessibilityRole="header">Your body stats</T>
            <T variant="callout" color={color.textMuted}>Used to work out your maintenance calories (Mifflin–St Jeor).</T>
          </View>
          <Segmented options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }] as const} value={sex} onChange={setSex} />
          {field(age, setAge, 'Age', 'yrs', 'number-pad')}
          {field(weight, setWeight, 'Body weight', units)}
          <View style={{ gap: space.sm }}>
            <View style={styles.field}>
              <T variant="subhead" style={{ flex: 1 }}>Height</T>
              <View style={{ width: 140 }}>
                <Segmented options={[{ value: 'cm', label: 'cm' }, { value: 'ftin', label: 'ft / in' }] as const} value={hUnit} onChange={switchHeight} />
              </View>
            </View>
            {hUnit === 'cm' ? field(height, setHeight, 'Height', 'cm') : (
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
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
            <T variant="subhead" style={{ fontWeight: '600' }}>Activity outside training</T>
            {ACTIVITY.map((a) => <OptionRow key={a} label={ACTIVITY_LABEL[a]} detail={ACTIVITY_DETAIL[a]} selected={activity === a} onPress={() => setActivity(a)} />)}
          </View>
          {!statsOk && (age || weight || height || feet) ? <T variant="footnote" color={color.textMuted}>Age 13 or over, weight and height are all needed.</T> : null}
          <Button label="Continue" disabled={!statsOk} onPress={next} />
        </View>
      ) : null}

      {step === 3 ? (
        <View style={{ gap: space.lg }}>
          <View style={{ gap: 4 }}>
            <T variant="title2" accessibilityRole="header">Set a target (optional)</T>
            <T variant="callout" color={color.textMuted}>A target weight and timeline set the daily number instead of the flat {goal === 'lose_fat' ? '−300' : '+300'}.</T>
          </View>
          {cutLocked ? (
            <Card style={{ gap: space.xs, borderColor: color.warning }}>
              <T variant="subhead" style={{ fontWeight: '600' }}>Paused until after your {t('{event}')}</T>
              <T variant="footnote" color={color.textMuted}>{t('Your {event} is under 3 weeks away, so Cut stays at the standard −300 a day. Talk to your coach before cutting weight.')}</T>
            </Card>
          ) : (
            <>
              {field(target, setTarget, 'Target weight', units)}
              {field(weeks, setWeeks, 'Timeline', 'weeks', 'number-pad')}
              <T variant="caption" color={color.textFaint}>Never below a safe floor or more than 500 over maintenance, however short the timeline.</T>
            </>
          )}
          <Button label="Continue" onPress={next} />
          {!cutLocked && (target || weeks) ? <Button label="Skip — no target" kind="ghost" size="md" onPress={() => { setTarget(''); setWeeks(''); next(); }} /> : null}
        </View>
      ) : null}

      {step === 4 ? (
        <View style={{ gap: space.lg }}>
          <View style={{ gap: 4 }}>
            <T variant="title2" accessibilityRole="header">Your nutrition plan</T>
            <T variant="callout" color={color.textMuted}>{GOAL_LABEL[goal].label} · {GOAL_LABEL[goal].detail.toLowerCase()}</T>
          </View>
          {preview ? (
            <View style={styles.planCard}>
              <View style={{ alignItems: 'center', gap: 2 }}>
                <T variant="number" tabular>{preview.kcal.toLocaleString()}</T>
                <T variant="footnote" color={color.textMuted}>kcal a day · maintenance ≈ {preview.tdee.toLocaleString()}</T>
              </View>
              <View style={styles.macros}>
                {([['Protein', preview.proteinG, color.chartLine2], ['Carbs', preview.carbsG, color.warning], ['Fat', preview.fatG, color.success]] as const).map(([l, v, c]) => (
                  <View key={l} style={styles.macro}>
                    <T variant="title3" tabular color={c} style={{ fontWeight: '700' }}>{v}g</T>
                    <T variant="caption" color={color.textFaint}>{l}</T>
                  </View>
                ))}
              </View>
              <T variant="caption" color={color.textFaint} center>Logged training and cardio are added on top each day.</T>
            </View>
          ) : null}
          {cutLocked ? <T variant="footnote" color={color.warning}>{t('{Event} in under 3 weeks: Cut stays at −300 a day.')}</T> : null}

          <Pressy onPress={() => setOwn((o) => !o)} style={styles.ownToggle} accessibilityRole="switch" accessibilityState={{ checked: own }} accessibilityLabel="I know my numbers">
            <Icon name={own ? 'checkmark.square.fill' : 'square'} size={20} color={own ? color.accent : color.textFaint} />
            <T variant="subhead" style={{ flex: 1 }}>I know my numbers</T>
          </Pressy>
          {own ? (
            <View style={{ gap: space.sm }}>
              {field(kcal, setKcal, 'Calories', 'kcal', 'number-pad')}
              {field(prot, setProt, 'Protein', 'g', 'number-pad')}
              {field(carb, setCarb, 'Carbs', 'g', 'number-pad')}
              {field(fat, setFat, 'Fat', 'g', 'number-pad')}
              <T variant="caption" color={color.textFaint}>Blank fields use the plan’s number. Your calories still never go under the safe floor near a {t('{event}')}.</T>
            </View>
          ) : null}

          <Button label="Save goal" icon="checkmark" disabled={!draft || !weightKg} loading={saving} onPress={() => { if (draft) void save(draft); }} />
          {g ? <Button label="Remove goal — use training ranges" kind="ghost" size="md" onPress={() => { void save(null); }} /> : null}
        </View>
      ) : null}

      <T variant="caption" color={color.textFaint} center>General fitness guidance, not medical advice.</T>
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.xl },
  head: { flexDirection: 'row', alignItems: 'center' },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.surfaceRaised },
  dotOn: { width: 22, backgroundColor: color.accent },
  field: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: { width: 110, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17, textAlign: 'right' },
  unit: { width: 44 },
  short: { width: 64 },
  planCard: { padding: space.xl, borderRadius: radius.lg, backgroundColor: color.surface, gap: space.lg },
  macros: { flexDirection: 'row', gap: space.sm },
  macro: { flex: 1, alignItems: 'center', paddingVertical: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, gap: 2 },
  ownToggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
}));
