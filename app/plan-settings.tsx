// "Your plan" (D17): split, lifting days, session length — one place, with a live preview of the coming week.
// Saving rebuilds the plan from today; logged history stays.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { track } from '../src/analytics/track';
import { recommendSplit, say, weekdayOf } from '../src/engine';
import { SESSION_MINUTES } from '../src/engine/templates';
import type { LiftingDays, Split } from '../src/engine/types';
import { localToday } from '../src/lib/ids';
import { useApp } from '../src/state/AppData';
import { futurePlan } from '../src/state/planCore';
import { Button } from '../src/ui/Button';
import { Card, Chip, Segmented, Stepper } from '../src/ui/controls';
import { haptic } from '../src/ui/haptics';
import { DAY_SHORT, REBUILD_NOTE, SPLITS, type SplitChoice } from '../src/ui/labels';
import { DAY_OPTIONS, daysHint } from '../src/ui/liftingDays';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, kindColor, kindLabel, radius, space } from '../src/ui/theme';

export default function PlanSettings() {
  const { data, actions } = useApp();
  const p = data.profile;
  const [split, setSplit] = useState<SplitChoice>(p?.split ?? 'recommended');
  const [days, setDays] = useState<LiftingDays>(p?.liftingDaysPerWeek ?? 3);
  const [minutes, setMinutes] = useState(p?.sessionMinutes ?? 45);
  const [saving, setSaving] = useState(false);
  const today = localToday();

  const draft = useMemo(() => {
    if (!p) return null;
    const { split: _s, ...rest } = p;
    return { ...rest, liftingDaysPerWeek: days, sessionMinutes: minutes, ...(split === 'recommended' ? {} : { split: split as Split }) };
  }, [p, split, days, minutes]);
  const preview = useMemo(() => (draft ? futurePlan({ ...data, profile: draft }, today).filter((s) => s.date <= addDaysISO(today, 6)) : []), [data, draft, today]);
  if (!p || !draft) return null;
  const rec = recommendSplit(p.goal ?? 'all_round', days);
  const hint = daysHint(days, split, { sport: p.sport, sessions: data.sport, goal: p.goal ?? 'all_round' });
  const changed = split !== (p.split ?? 'recommended') || days !== p.liftingDaysPerWeek || minutes !== p.sessionMinutes;

  const save = async () => {
    setSaving(true);
    const ok = await safely('save your plan', async () => { await actions.updateProfile(draft); return true; });
    if (!ok) { setSaving(false); return; }
    track('plan_settings_saved', { split, days, minutes });
    haptic.commit();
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
        <T variant="subhead">Session length</T>
        <Stepper label="minutes" value={minutes} step={SESSION_MINUTES.step} min={SESSION_MINUTES.min} max={SESSION_MINUTES.max} onChange={setMinutes} />
        <T variant="footnote" color={color.textMuted}>Plus a 5-minute warm-up. Different one day? Use “More or less time?” on Today instead.</T>
      </View>

      <Card style={{ gap: space.sm }}>
        <T variant="eyebrow" color={color.textMuted}>Next 7 days{changed ? ' with these settings' : ''}</T>
        {preview.length === 0 ? <T variant="footnote" color={color.textMuted}>No lifting in the next 7 days.</T> : preview.map((s) => (
          <View key={s.id} style={styles.prev}>
            <T variant="footnote" color={color.textMuted} style={{ width: 36 }}>{DAY_SHORT[weekdayOf(s.date)]}</T>
            <View style={[styles.bar, { backgroundColor: kindColor[s.kind] }]} />
            <T variant="subhead" style={{ flex: 1 }}>{kindLabel[s.kind]}</T>
            <T variant="footnote" color={color.textMuted} tabular>{s.exercises.length} ex · {s.minutes} min</T>
          </View>
        ))}
      </Card>

      <T variant="footnote" color={color.textMuted}>{REBUILD_NOTE}</T>
      <Button label="Save plan" icon="checkmark" disabled={!changed} loading={saving} onPress={save} />
    </ScrollView>
  );
}

const addDaysISO = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.xl },
  head: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  prev: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32 },
  bar: { width: 4, height: 20, borderRadius: radius.pill },
});
