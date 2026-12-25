// "Your plan" (D17): split, lifting days, session length — one place, with a live preview of the coming week.
// Saving rebuilds the plan from today; logged history stays. Weekly layout: pin a session or rest to a weekday;
// if the pins don't fit the lifting-days setting, the screen asks before changing it.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { track } from '../src/analytics/track';
import { recommendSplit, say, weekdayOf } from '../src/engine';
import { WEEKDAY_NAMES } from '../src/engine/dates';
import { SESSION_MINUTES } from '../src/engine/templates';
import type { LiftingDays, Split, WeekLayout, Weekday } from '../src/engine/types';
import { localToday } from '../src/lib/ids';
import { usePro } from '../src/purchases/ProProvider';
import { useApp } from '../src/state/AppData';
import { fitLayout, layoutCheck, layoutLabel, layoutOptions, layoutValue } from '../src/state/layout';
import { futurePlan } from '../src/state/planCore';
import { chooseOne, Group, Row } from '../src/ui/SettingsList';
import { Button } from '../src/ui/Button';
import { Card, Chip, Segmented, Stepper } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { DAY_SHORT, REBUILD_NOTE, sessionTitle, SPLITS, type SplitChoice } from '../src/ui/labels';
import { DAY_OPTIONS, daysHint } from '../src/ui/liftingDays';
import { openPaywall } from '../src/ui/Locked';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, kindColor, radius, space, themed } from '../src/ui/theme';

export default function PlanSettings() {
  const { data, actions } = useApp();
  const { pro } = usePro();
  const p = data.profile;
  const [split, setSplit] = useState<SplitChoice>(p?.split ?? 'recommended');
  const [days, setDays] = useState<LiftingDays>(p?.liftingDaysPerWeek ?? 3);
  const [minutes, setMinutes] = useState(p?.sessionMinutes ?? 45);
  const [layout, setLayout] = useState<WeekLayout>(p?.layout ?? {});
  const [intensity, setIntensity] = useState<'normal' | 'hard'>(p?.intensity ?? 'normal');
  const [style, setStyle] = useState<'camp' | 'own'>(p?.planStyle ?? 'camp');
  const [saving, setSaving] = useState(false);
  const today = localToday();

  const draft = useMemo(() => {
    if (!p) return null;
    const { split: _s, layout: _l, intensity: _i, planStyle: _ps, ...rest } = p;
    const eff = split === 'recommended' ? recommendSplit(p.goal ?? 'all_round', days).split : (split as Split);
    const fitted = fitLayout(layout, eff); // pins the chosen split doesn't have become Camp's pick
    return {
      ...rest, liftingDaysPerWeek: days, sessionMinutes: minutes, ...(split === 'recommended' ? {} : { split: split as Split }),
      ...(Object.keys(fitted).length ? { layout: fitted } : {}),
      ...(intensity === 'hard' ? { intensity: 'hard' as const } : {}),
      ...(style === 'own' ? { planStyle: 'own' as const } : {}),
    };
  }, [p, split, days, minutes, layout, intensity, style]);
  const preview = useMemo(() => (draft ? futurePlan({ ...data, profile: draft }, today).filter((s) => s.date <= addDaysISO(today, 6)) : []), [data, draft, today]);
  if (!p || !draft) return null;
  const rec = recommendSplit(p.goal ?? 'all_round', days);
  const hint = daysHint(days, split, { sport: p.sport, sessions: data.sport, goal: p.goal ?? 'all_round' });
  const effSplit = draft.split ?? rec.split;
  const sameLayout = JSON.stringify(draft.layout ?? {}) === JSON.stringify(p.layout ?? {});
  const changed = split !== (p.split ?? 'recommended') || days !== p.liftingDaysPerWeek || minutes !== p.sessionMinutes || !sameLayout
    || intensity !== (p.intensity ?? 'normal') || style !== (p.planStyle ?? 'camp');
  const teen = p.ageBand === '13_15'; // Hard is hidden (and ignored by the engine) for 13–15

  const pickDay = async (d: Weekday) => {
    const opts = layoutOptions(effSplit);
    const v = await chooseOne(WEEKDAY_NAMES[d], opts, layoutValue(draft.layout?.[d]));
    if (v === null) return;
    const slot = opts.find((o) => o.value === v)!.slot;
    const { [d]: _old, ...others } = draft.layout ?? {};
    setLayout(slot ? { ...others, [d]: slot } : others);
  };

  // The layout and the lifting-days setting must agree. Never change the days silently: ask first.
  const trySave = () => {
    const check = layoutCheck(draft.layout ?? {}, days);
    if (!check) { void save(days); return; }
    if (check.change === 'impossible') {
      Alert.alert('That layout doesn’t fit', 'Camp plans 2 to 6 lifting days a week. Leave at least 2 days open and pin no more than 6.');
      return;
    }
    const pins = Object.values(draft.layout ?? {}).filter((s) => s !== 'rest').length;
    const body = check.change === 'raise'
      ? `Your layout pins ${pins} lifting days, but your plan is ${days} days a week.`
      : `Your rest days leave ${check.to} days for lifting, but your plan is ${days} days a week.`;
    Alert.alert(`Change to ${check.to} days a week?`, body, [
      { text: 'Cancel', style: 'cancel' },
      { text: `Make it ${check.to} days`, onPress: () => { setDays(check.to); void save(check.to); } },
    ]);
  };

  const save = async (liftingDays: LiftingDays) => {
    setSaving(true);
    const ok = await safely('save your plan', async () => { await actions.updateProfile({ ...draft, liftingDaysPerWeek: liftingDays }); return true; });
    if (!ok) { setSaving(false); return; }
    track('plan_settings_saved', { split, days: liftingDays, minutes, layoutDays: Object.keys(draft.layout ?? {}).length, intensity });
    haptics.commit();
    router.back();
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>Your plan</T>
        <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
      </View>

      <View style={{ gap: space.sm }}>
        <T variant="subhead">Lifting days per week</T>
        <Segmented options={DAY_OPTIONS} value={days} onChange={setDays} size="lg" />
        <T variant="footnote" color={hint.warn ? color.warning : color.textMuted}>{hint.text}</T>
      </View>

      <View style={{ gap: space.sm }}>
        <T variant="subhead">Split</T>
        <View style={styles.chips}>
          {SPLITS.map((s) => <Chip key={s.value} label={s.label} selected={split === s.value} onPress={() => setSplit(s.value)} />)}
        </View>
        <T variant="footnote" color={color.textMuted}>Recommended for {days} days: {say(rec.reason)}</T>
      </View>

      <View style={{ gap: space.sm }}>
        <T variant="subhead">Who builds the sessions</T>
        <Segmented options={[{ value: 'camp' as const, label: 'Camp' }, { value: 'own' as const, label: 'I build my own' }]} value={style} onChange={setStyle} />
        <T variant="footnote" color={color.textMuted}>
          {style === 'own'
            ? `Your workouts go on your lifting days${pro ? '' : ' (with Pro)'}; days with nothing to fit get Camp’s session. Taper weeks and protective days stay Camp’s.`
            : 'Camp picks the exercises, sets and weights. You can still create and start your own workouts from Today.'}
        </T>
      </View>

      <View style={{ gap: space.sm }}>
        <T variant="subhead">Session length</T>
        <Stepper label="minutes" value={minutes} step={SESSION_MINUTES.step} min={SESSION_MINUTES.min} max={SESSION_MINUTES.max} onChange={setMinutes} />
        <T variant="footnote" color={color.textMuted}>Plus a 5-minute warm-up. Different one day? Use “More or less time?” on Today instead.</T>
      </View>

      {teen ? null : (
        <View style={{ gap: space.sm }}>
          <T variant="subhead">Intensity{pro ? '' : ' · Pro'}</T>
          {pro ? (
            <Segmented options={[{ value: 'normal' as const, label: 'Normal' }, { value: 'hard' as const, label: 'Hard' }]} value={intensity} onChange={setIntensity} />
          ) : (
            <Group><Row icon="flame.fill" label="Hard" value="Pro" onPress={() => openPaywall('settings')} /></Group>
          )}
          <T variant="footnote" color={color.textMuted}>Hard: closer to failure, more sets, shorter rest. Safety adjustments still apply.</T>
        </View>
      )}

      <Group title="Weekly layout" footer="Pin a session or a rest day to any day. Camp fills the other days around your training, and still keeps heavy work light before hard sessions.">
        {([0, 1, 2, 3, 4, 5, 6] as Weekday[]).map((d) => (
          <Row key={d} label={WEEKDAY_NAMES[d]} value={layoutLabel(draft.layout?.[d], effSplit)} onPress={() => { void pickDay(d); }} />
        ))}
      </Group>

      <Group title="Exercises" footer={pro
        ? 'Every week: lifts Camp fits in at least once a week, when it’s safe. Never: lifts Camp won’t pick.'
        : 'Pro: keep lifts in every week, or out of your plan for good. Your lists are kept while Pro is off.'}>
        <Row icon="star.fill" label={`Every week (${p.favourites?.length ?? 0})`} value={pro ? undefined : 'Pro'}
          onPress={() => (pro ? router.push({ pathname: '/exercise-prefs', params: { list: 'favourite' } }) : openPaywall('settings'))} />
        <Row icon="nosign" label={`Never (${p.never?.length ?? 0})`} value={pro ? undefined : 'Pro'}
          onPress={() => (pro ? router.push({ pathname: '/exercise-prefs', params: { list: 'never' } }) : openPaywall('settings'))} />
        <Row icon="list.bullet" label={`My workouts (${data.savedWorkouts?.length ?? 0})`} onPress={() => router.push('/workouts')} />
      </Group>

      <Card style={{ gap: space.sm }}>
        <T variant="eyebrow" color={color.textMuted}>Next 7 days{changed ? ' with these settings' : ''}</T>
        {preview.length === 0 ? <T variant="footnote" color={color.textMuted}>No lifting in the next 7 days.</T> : preview.map((s) => (
          <View key={s.id} style={styles.prev}>
            <T variant="footnote" color={color.textMuted} style={{ width: 36 }}>{DAY_SHORT[weekdayOf(s.date)]}</T>
            <View style={[styles.bar, { backgroundColor: kindColor[s.kind] }]} />
            <T variant="subhead" style={{ flex: 1 }}>{sessionTitle(s)}</T>
            <T variant="footnote" color={color.textMuted} tabular>{s.exercises.length} ex · {s.minutes} min</T>
          </View>
        ))}
      </Card>

      <T variant="footnote" color={color.textMuted}>{REBUILD_NOTE}</T>
      <Button label="Save plan" icon="checkmark" disabled={!changed} loading={saving} onPress={trySave} />
    </ScrollView>
  );
}

const addDaysISO = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.xl },
  head: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  prev: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32 },
  bar: { width: 4, height: 20, borderRadius: radius.pill },
}));
