import { router } from 'expo-router';
import { View } from 'react-native';
import { useDraft } from '../../src/state/onboarding';
import { DAY_OPTIONS, daysHint } from '../../src/ui/liftingDays';
import { Segmented } from '../../src/ui/controls';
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
  return (
    <OnboardingFrame step="days" title="How much lifting?" cta="Continue" onNext={() => router.push('/lifting')}>
      <Field label="Lifting days per week">
        <Segmented options={DAY_OPTIONS} value={draft.liftingDaysPerWeek} onChange={(v) => update({ liftingDaysPerWeek: v })} size="lg" />
        <T variant="footnote" color={hint.warn ? color.warning : color.textMuted}>{hint.text}</T>
      </Field>
      <Field label="Session length" hint="Plus a 5-minute warm-up.">
        <Segmented options={[{ value: 30, label: '30 min' }, { value: 45, label: '45 min' }, { value: 60, label: '60 min' }] as const}
          value={draft.sessionMinutes} onChange={(v) => update({ sessionMinutes: v })} size="lg" />
      </Field>
      <Field label="Weights in">
        <Segmented options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }] as const}
          value={draft.units} onChange={(v) => update({ units: v })} />
      </Field>
    </OnboardingFrame>
  );
}
