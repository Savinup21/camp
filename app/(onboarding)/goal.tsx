import { sportFill } from '../../src/sports/tokens';
import { router } from 'expo-router';
import { View } from 'react-native';
import { recommendSplit, say } from '../../src/engine';
import { useDraft } from '../../src/state/onboarding';
import { GOALS, SPLITS } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { OptionRow } from '../../src/ui/OptionRow';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

export default function GoalStep() {
  const { draft, update } = useDraft();
  const rec = recommendSplit(draft.goal, draft.liftingDaysPerWeek);
  return (
    <OnboardingFrame
      step="goal"
      title="Your lifting goal"
      subtitle={sportFill('What should the lifting do for you? When you’re building toward a date, the {block} plan takes over.', draft.sport)}
      cta="Continue"
      onNext={() => router.push('/equipment')}
    >
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {GOALS.map((g) => (
          <OptionRow key={g.value} label={g.label} detail={g.detail} selected={draft.goal === g.value} onPress={() => update({ goal: g.value })} />
        ))}
      </View>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        <T variant="headline">How it’s split</T>
        <T variant="footnote" color={color.textMuted}>
          Recommended for {draft.liftingDaysPerWeek} days: {say(rec.reason)} You’ll confirm the number of days in a moment.
        </T>
        {SPLITS.map((s) => (
          <OptionRow key={s.value} label={s.label} detail={s.detail} selected={draft.split === s.value} onPress={() => update({ split: s.value })} />
        ))}
      </View>
    </OnboardingFrame>
  );
}
