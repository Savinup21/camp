// Camp tab (middle): event countdown, phases, recovery week, private note — or the Season (season sports, Part 4).
import { CampSection } from '../../src/ui/premium/CampSection';
import { Screen } from '../../src/ui/Screen';
import { useSport } from '../../src/ui/useSport';

export default function CampTab() {
  const { v } = useSport();
  return (
    <Screen title={v.block} edges={['top']}>
      <CampSection />
    </Screen>
  );
}
