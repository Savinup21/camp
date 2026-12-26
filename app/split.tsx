// Split gallery (Workouts tab, FormX's preset picker): Camp's pick or one of the three splits, each with its days and
// how many workouts are already assigned. Saving changes only the split (and drops day pins the new split can't use,
// as Plan settings does). Assigned workouts stay on their days and are used whenever their split is the athlete's.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { track } from '../src/analytics/track';
import { daysOf, recommendSplit, say, SPLIT_BLURB, SPLIT_LABEL, SPLIT_ORDER } from '../src/engine';
import type { Split } from '../src/engine/types';
import { useApp } from '../src/state/AppData';
import { fitLayout } from '../src/state/layout';
import { Button } from '../src/ui/Button';
import { Radio } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { Pressy } from '../src/ui/Pressy';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

type Choice = Split | 'recommended';

export default function SplitGallery() {
  const { data, actions } = useApp();
  const p = data.profile;
  const [choice, setChoice] = useState<Choice>(p?.split ?? 'recommended');
  const [saving, setSaving] = useState(false);
  if (!p) return null;
  const rec = recommendSplit(p.goal ?? 'all_round', p.liftingDaysPerWeek);
  const saved = data.savedWorkouts ?? [];
  const assigned = (s: Split) => saved.filter((w) => w.day && daysOf(s).some((d) => d.id === w.day)).length;
  const changed = choice !== (p.split ?? 'recommended');

  const save = async () => {
    setSaving(true);
    const eff: Split = choice === 'recommended' ? rec.split : choice;
    const { split: _s, layout, ...rest } = p;
    const fitted = fitLayout(layout ?? {}, eff);
    const ok = await safely('change your split', async () => {
      await actions.updateProfile({ ...rest, ...(choice === 'recommended' ? {} : { split: choice }), ...(Object.keys(fitted).length ? { layout: fitted } : {}) });
      return true;
    });
    setSaving(false);
    if (!ok) return;
    track('plan_settings_saved', { split: choice, days: p.liftingDaysPerWeek, minutes: p.sessionMinutes, layoutDays: Object.keys(fitted).length, intensity: p.intensity ?? 'normal' });
    haptics.commit();
    router.back();
  };

  const option = (value: Choice, title: string, body: string, days: string[], badge?: string) => {
    const on = choice === value;
    return (
      <Pressy key={value} onPress={() => { haptics.select(); setChoice(value); }} style={[styles.card, on && styles.cardOn]}
        accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${title}. ${body}${badge ? ` ${badge}.` : ''}`}>
        <View style={styles.cardHead}>
          <T variant="headline" style={{ flex: 1 }}>{title}</T>
          {badge ? <View style={styles.badge}><T variant="caption" color={color.accent} style={styles.badgeText}>{badge}</T></View> : null}
          <Radio on={on} />
        </View>
        <T variant="footnote" color={color.textMuted}>{body}</T>
        {days.length ? (
          <View style={styles.days}>{days.map((d) => <View key={d} style={styles.chip}><T variant="caption" style={{ fontWeight: '600' }}>{d}</T></View>)}</View>
        ) : null}
      </Pressy>
    );
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>Choose your split</T>
        <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
      </View>
      <T variant="callout" color={color.textMuted}>Camp places the days around your training either way. Workouts you’ve assigned stay on their days.</T>
      {option('recommended', 'Camp’s pick', `${SPLIT_LABEL[rec.split]} for ${p.liftingDaysPerWeek} days: ${say(rec.reason)}`, [])}
      {SPLIT_ORDER.map((s) => {
        const n = assigned(s);
        return option(s, SPLIT_LABEL[s], SPLIT_BLURB[s], daysOf(s).map((d) => d.label),
          s === rec.split ? `Best for ${p.liftingDaysPerWeek} days` : n ? `${n} assigned` : undefined);
      })}
      <Button label="Use this split" icon="checkmark" disabled={!changed} loading={saving} onPress={() => { void save(); }} />
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center' },
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface, borderWidth: 1.5, borderColor: 'transparent' },
  cardOn: { borderColor: color.accent },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: `${color.accent}1f` },
  badgeText: { fontSize: 10, fontWeight: '800' },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: color.surfaceRaised },
}));
