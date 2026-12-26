// Camp (moved off the tab bar 2026-12-26 for the Workouts tab): event countdown, phases, recovery week, private
// note — or the Season (season sports, Part 4). Opened from the Camp card on Today.
import { router } from 'expo-router';
import { CampSection } from '../src/ui/premium/CampSection';
import { Button } from '../src/ui/Button';
import { Screen } from '../src/ui/Screen';
import { useSport } from '../src/ui/useSport';

export default function CampScreen() {
  const { v } = useSport();
  return (
    <Screen title={v.block} edges={['top', 'bottom']} accessory={<Button label="Done" kind="ghost" size="md" onPress={() => router.back()} />}>
      <CampSection />
    </Screen>
  );
}
