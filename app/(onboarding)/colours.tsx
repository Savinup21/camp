import { router } from 'expo-router';
import { useState } from 'react';
import { track } from '../../src/analytics/track';
import { useDraft } from '../../src/state/onboarding';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { PalettePicker } from '../../src/ui/PalettePicker';
import type { ColourChoice } from '../../src/ui/palettes';
import { paletteId, setPalette } from '../../src/ui/theme';

/**
 * D30: pick the app's colours. The current palette is preselected, so Continue is always fine.
 * Tapping only changes the preview; Continue applies it once. Re-colouring re-mounts onboarding, so the next
 * step is saved first and onboarding resumes straight on it.
 */
export default function ColoursStep() {
  const { draft, saveStepNow } = useDraft();
  const [picked, setPicked] = useState<ColourChoice>(paletteId());
  const next = async () => {
    if (picked === paletteId()) { router.push('/commit'); return; }
    track('palette_chosen', { palette: picked, where: 'onboarding' });
    await saveStepNow('commit');
    setPalette(picked);
  };
  return (
    <OnboardingFrame step="colours" title="Pick your colours" subtitle="Your sport’s colours, or pick your own. Change it any time in Settings." cta="Continue" onNext={() => { void next(); }}>
      <PalettePicker value={picked} onChange={setPicked} sport={draft.sport} />
    </OnboardingFrame>
  );
}
