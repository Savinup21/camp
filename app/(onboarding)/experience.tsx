import { router } from 'expo-router';
import { View } from 'react-native';
import { useDraft } from '../../src/state/onboarding';
import { canContinue } from '../../src/state/onboardingDraft';
import { Card, Segmented } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { AGE_OPTIONS, EXPERIENCE } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { OptionRow } from '../../src/ui/OptionRow';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

export default function ExperienceStep() {
  const { draft, update } = useDraft();
  const blocked = draft.ageBand === 'under_13';
  return (
    <OnboardingFrame
      step="experience"
      title="Strength training experience"
      subtitle="How much lifting have you done?"
      cta="Continue"
      ctaDisabled={!canContinue(draft, 'experience')}
      onNext={() => router.push('/goal')}
    >
      <View style={{ gap: space.sm }}>
        {EXPERIENCE.map((e) => (
          <OptionRow key={e.value} label={e.label} detail={e.detail} selected={draft.experience === e.value} onPress={() => update({ experience: e.value })} />
        ))}
      </View>
      <View style={{ gap: space.sm }}>
        <T variant="headline">How old are you?</T>
        <T variant="footnote" color={color.textMuted}>So we can keep the plan right for you.</T>
        <Segmented options={AGE_OPTIONS} value={draft.ageBand} onChange={(v) => update({ ageBand: v })} size="lg" />
        {blocked ? (
          <Card style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', borderColor: color.warning }}>
            <Icon name="hand.raised.fill" size={18} color={color.warning} />
            <T variant="callout" style={{ flex: 1 }} accessibilityLiveRegion="polite">Camp is for ages 13 and up.</T>
          </Card>
        ) : null}
      </View>
    </OnboardingFrame>
  );
}
