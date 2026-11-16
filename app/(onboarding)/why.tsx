import { router } from 'expo-router';
import { View } from 'react-native';
import { track } from '../../src/analytics/track';
import { useDraft } from '../../src/state/onboarding';
import { defaultsFromPains, painsFor } from '../../src/state/onboardingCopy';
import type { Pain } from '../../src/state/onboardingDraft';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { OptionRow } from '../../src/ui/OptionRow';
import { space } from '../../src/ui/theme';

export default function WhyStep() {
  const { draft, update } = useDraft();
  const toggle = (p: Pain) =>
    update({ pains: draft.pains.includes(p) ? draft.pains.filter((x) => x !== p) : [...draft.pains, p] });
  const next = () => {
    track('onboarding_pains', { pains: draft.pains.join(',') || 'none' });
    update(defaultsFromPains(draft.pains));
    router.push('/schedule');
  };
  return (
    <OnboardingFrame
      step="why"
      title="What’s hardest right now?"
      subtitle="Pick any that fit. Camp shapes your plan around them."
      cta={draft.pains.length ? 'Continue' : 'None of these'}
      onNext={next}
    >
      <View style={{ gap: space.sm }}>
        {painsFor(draft.sport).map((p) => (
          <OptionRow key={p.value} label={p.label} selected={draft.pains.includes(p.value)} onPress={() => toggle(p.value)} />
        ))}
      </View>
    </OnboardingFrame>
  );
}
