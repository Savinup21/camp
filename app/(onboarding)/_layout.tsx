import { router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { OnboardingProvider, useDraft } from '../../src/state/onboarding';
import { color } from '../../src/ui/theme';

/** Killed mid-onboarding → reopen on the saved step. */
function Resume() {
  const { savedStep } = useDraft();
  useEffect(() => {
    if (savedStep !== 'welcome') requestAnimationFrame(() => router.replace(`/${savedStep}`));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg }, gestureEnabled: true }} />;
}

export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Resume />
    </OnboardingProvider>
  );
}
