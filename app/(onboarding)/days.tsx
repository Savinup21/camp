// Camp 2.0 step 6: lifting availability — days per week, session length, preferred days (optional), units.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { Weekday } from '../../src/engine/types';
import { useDraft } from '../../src/state/onboarding';
import { DAY_OPTIONS, daysHint } from '../../src/ui/liftingDays';
import { Chip, Segmented } from '../../src/ui/controls';
import { DAY_SHORT } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <T variant="headline">{label}</T>
      {hint ? <T variant="footnote" color={color.textMuted}>{hint}</T> : null}
      {children}
    </View>
  );
}

export default function DaysStep() {
  const { draft, update } = useDraft();
  const hint = daysHint(draft.liftingDaysPerWeek, draft.split, { sport: draft.sport ?? 'other', sessions: draft.sportSessions, goal: draft.goal });
  const preferred = draft.preferredDays ?? [];
  const toggle = (d: Weekday) => update({ preferredDays: preferred.includes(d) ? preferred.filter((x) => x !== d) : [...preferred, d].sort((a, b) => a - b) });
  const tooFew = preferred.length > 0 && preferred.length < draft.liftingDaysPerWeek;
  return (
    <OnboardingFrame step="days" title="Lifting availability" cta="Continue" onNext={() => router.push('/review')}>
      <Field label="Lifting days per week">
        <Segmented options={DAY_OPTIONS} value={draft.liftingDaysPerWeek} onChange={(v) => update({ liftingDaysPerWeek: v })} size="lg" />
        <T variant="footnote" color={hint.warn ? color.warning : color.textMuted}>{hint.text}</T>
      </Field>
      <Field label="Session length" hint="Plus a 5-minute warm-up.">
        <Segmented options={[{ value: 30, label: '30 min' }, { value: 45, label: '45 min' }, { value: 60, label: '60 min' }] as const}
          value={draft.sessionMinutes} onChange={(v) => update({ sessionMinutes: v })} size="lg" />
      </Field>
      <Field label="Preferred days (optional)" hint="Leave empty and Camp picks the best days around your sport.">
        <View style={styles.chips}>
          {DAY_SHORT.map((label, i) => (
            <Chip key={label} label={label} selected={preferred.includes(i as Weekday)} onPress={() => toggle(i as Weekday)} />
          ))}
        </View>
        {tooFew ? (
          <T variant="footnote" color={color.warning}>Pick at least {draft.liftingDaysPerWeek} days, or leave it empty — until then Camp picks the days.</T>
        ) : null}
      </Field>
      <Field label="Weights in">
        <Segmented options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }] as const}
          value={draft.units} onChange={(v) => update({ units: v })} />
      </Field>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
