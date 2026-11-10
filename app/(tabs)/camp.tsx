// Camp tab (middle): fight countdown, phases, recovery week, private note.
import { CampSection } from '../../src/ui/premium/CampSection';
import { Screen } from '../../src/ui/Screen';

export default function CampTab() {
  return (
    <Screen title="Camp" edges={['top']}>
      <CampSection />
    </Screen>
  );
}
