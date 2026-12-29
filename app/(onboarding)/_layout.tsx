import { router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { trackOnce } from '../../src/analytics/track';
import { OnboardingProvider, useDraft } from '../../src/state/onboarding';
import { FIRST_STEP } from '../../src/state/onboardingDraft';
import { color } from '../../src/ui/theme';

/** Killed mid-onboarding → reopen on the saved step. */
function Resume() {
  const { savedStep } = useDraft();
  useEffect(() => {
    trackOnce('onboarding_started');
    if (savedStep !== FIRST_STEP) requestAnimationFrame(() => router.replace(`/${savedStep}`));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg }, gestureEnabled: true }}>
      <Stack.Screen name="welcome-back" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
    </Stack>
  );
}

export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Resume />
    </OnboardingProvider>
  );
}
