import { router } from 'expo-router';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { PalettePicker } from '../../src/ui/PalettePicker';

/** D30: pick the app's colours. Corner orange is preselected, so Continue is always fine. */
export default function ColoursStep() {
  return (
    <OnboardingFrame step="colours" title="Pick your colours" subtitle="Tap one to see the app in it. Change it any time in Settings." cta="Continue" onNext={() => router.push('/commit')}>
      <PalettePicker where="onboarding" />
    </OnboardingFrame>
  );
}
