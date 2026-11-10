// Fuel tab: food logging (free) + the training-sized budget, goals and photo estimates (Pro).
import { NutritionSection } from '../../src/ui/premium/NutritionSection';
import { Screen } from '../../src/ui/Screen';

export default function FuelTab() {
  return (
    <Screen title="Fuel" edges={['top']}>
      <NutritionSection />
    </Screen>
  );
}
