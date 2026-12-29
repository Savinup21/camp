// Camp 2.0 step 4: the training goal. The split has a sensible default (Camp's pick) and lives in the Workouts tab.
import { router } from 'expo-router';
import { View } from 'react-native';
import { useDraft } from '../../src/state/onboarding';
import { GOALS } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { OptionRow } from '../../src/ui/OptionRow';

export default function GoalStep() {
  const { draft, update } = useDraft();
  return (
    <OnboardingFrame step="goal" title="Training goal" subtitle="What should the lifting do for you?" cta="Continue" onNext={() => router.push('/equipment')}>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup">
        {GOALS.map((g) => (
          <OptionRow key={g.value} label={g.label} detail={g.detail} selected={draft.goal === g.value} onPress={() => update({ goal: g.value })} />
        ))}
      </View>
    </OnboardingFrame>
  );
}
