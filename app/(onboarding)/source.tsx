import { router } from 'expo-router';
import { useRef } from 'react';
import { View } from 'react-native';
import { track } from '../../src/analytics/track';
import { useDraft } from '../../src/state/onboarding';
import type { Source } from '../../src/state/onboardingDraft';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { OptionRow } from '../../src/ui/OptionRow';
import { space } from '../../src/ui/theme';

const SOURCES: { value: Source; label: string }[] = [
  { value: 'tiktok', label: 'TikTok' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'friend_coach', label: 'A friend or my coach' },
  { value: 'app_store', label: 'Searching the App Store' },
  { value: 'other', label: 'Somewhere else' },
];

export default function SourceStep() {
  const { draft, update } = useDraft();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pick = (source: Source) => {
    update({ source });
    track('onboarding_source', { source });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => router.push('/reminders'), 280);
  };
  return (
    <OnboardingFrame step="source" title="How did you hear about Camp?" subtitle="Helps us reach more fighters." skip={{ onPress: () => router.push('/reminders') }}>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {SOURCES.map((s) => <OptionRow key={s.value} label={s.label} selected={draft.source === s.value} onPress={() => pick(s.value)} />)}
      </View>
    </OnboardingFrame>
  );
}
