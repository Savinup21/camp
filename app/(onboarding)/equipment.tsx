import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { Equipment } from '../../src/engine/types';
import { useDraft } from '../../src/state/onboarding';
import { Chip } from '../../src/ui/controls';
import { EQUIPMENT, FULL_GYM } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

export default function EquipmentStep() {
  const { draft, update } = useDraft();
  const has = (e: Equipment) => draft.equipment.includes(e);
  const toggle = (e: Equipment) => update({ equipment: has(e) ? draft.equipment.filter((x) => x !== e) : [...draft.equipment, e] });
  const full = FULL_GYM.every(has);
  const count = draft.equipment.filter((e) => e !== 'bodyweight').length;
  return (
    <OnboardingFrame
      step="equipment"
      title="What can you use?"
      subtitle="Pick everything you have access to. Bodyweight always counts."
      cta="Continue"
      onNext={() => router.push('/days')}
    >
      <View style={styles.chips}>
        <Chip label="Full gym" selected={full} onPress={() => update({ equipment: full ? ['bodyweight'] : [...FULL_GYM] })} tint={color.text} />
        <Chip label="Bodyweight only" selected={count === 0} onPress={() => update({ equipment: ['bodyweight'] })} tint={color.text} />
      </View>
      <View style={styles.chips}>
        {EQUIPMENT.map((e) => <Chip key={e.value} label={e.label} selected={has(e.value)} onPress={() => toggle(e.value)} />)}
      </View>
      <T variant="footnote" color={color.textMuted}>
        {count === 0 ? 'No problem — every session works with bodyweight alone.' : `${count} selected. You can change this later.`}
      </T>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
