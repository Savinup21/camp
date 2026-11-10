import { router } from 'expo-router';
import { View } from 'react-native';
import { useDraft } from '../../src/state/onboarding';
import { SPORTS } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { OptionRow } from '../../src/ui/OptionRow';
import { space } from '../../src/ui/theme';

export default function SportStep() {
  const { draft, update } = useDraft();
  return (
    <OnboardingFrame
      step="sport"
      title="What do you train?"
      subtitle="Pick your main sport. We’ll talk your language."
      cta="Continue"
      ctaDisabled={!draft.sport}
      onNext={() => router.push('/schedule')}
    >
      <View style={{ gap: space.sm }}>
        {SPORTS.map((s) => (
          <OptionRow key={s.value} label={s.label} selected={draft.sport === s.value} onPress={() => update({ sport: s.value })} />
        ))}
      </View>
    </OnboardingFrame>
  );
}
