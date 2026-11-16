import { router } from 'expo-router';
import { useRef } from 'react';
import { View } from 'react-native';
import { useDraft } from '../../src/state/onboarding';
import { sportEcho } from '../../src/state/onboardingCopy';
import { SPORTS } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { OptionRow } from '../../src/ui/OptionRow';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

/** Single question → a tap answers and moves on (after a beat so the selection registers). */
export const ADVANCE_MS = 280;

export default function SportStep() {
  const { draft, update } = useDraft();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pick = (sport: (typeof SPORTS)[number]['value']) => {
    update({ sport });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => router.push('/why'), ADVANCE_MS);
  };
  const echo = sportEcho(draft.sport);
  return (
    <OnboardingFrame step="sport" title="What do you train?" subtitle="Pick your main sport. We’ll talk your language.">
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {SPORTS.map((s) => (
          <OptionRow key={s.value} label={s.label} selected={draft.sport === s.value} onPress={() => pick(s.value)} />
        ))}
      </View>
      {echo ? <T variant="footnote" color={color.textMuted} accessibilityLiveRegion="polite">{echo}</T> : null}
    </OnboardingFrame>
  );
}
