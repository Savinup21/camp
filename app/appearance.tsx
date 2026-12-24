// Settings → Colours (route /appearance — /colours is the onboarding step). Pick with a live preview;
// "Use these colours" applies once and returns to Settings.
// (Applying re-mounts the screen tree so every screen redraws; PaletteReturn puts the athlete back on Settings.)
import { router } from 'expo-router';
import { useState } from 'react';
import { track } from '../src/analytics/track';
import { Button } from '../src/ui/Button';
import { PalettePicker } from '../src/ui/PalettePicker';
import type { ColourChoice } from '../src/ui/palettes';
import { useSport } from '../src/ui/useSport';
import { Screen } from '../src/ui/Screen';
import { paletteId, setPalette } from '../src/ui/theme';

export default function Colours() {
  const { sport } = useSport();
  const [picked, setPicked] = useState<ColourChoice>(paletteId());
  const changed = picked !== paletteId();
  const apply = () => {
    if (!changed) { router.back(); return; }
    track('palette_chosen', { palette: picked, where: 'settings' });
    // Back to Settings first, then re-colour: the screen tree re-mounts on Settings itself, never on this route.
    router.back();
    requestAnimationFrame(() => setPalette(picked, '/settings'));
  };
  return (
    <Screen edges={['bottom']} footer={<Button label={changed ? 'Use these colours' : 'Done'} kind={changed ? 'primary' : 'secondary'} onPress={apply} />}>
      <PalettePicker value={picked} onChange={setPicked} sport={sport.id} />
    </Screen>
  );
}
