// Camp 2.0 step 5: available equipment — three presets, or pick items yourself.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Equipment } from '../../src/engine/types';
import { useDraft } from '../../src/state/onboarding';
import { Chip } from '../../src/ui/controls';
import { BASIC_GYM, EQUIPMENT, FULL_GYM, HOME_EQUIPMENT } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { OptionRow } from '../../src/ui/OptionRow';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

const PRESETS = [
  { id: 'full', label: 'Full gym', detail: 'Barbells, racks, machines, cables', set: FULL_GYM },
  { id: 'basic', label: 'Basic gym', detail: 'Barbell, dumbbells, bench, pull-up bar', set: BASIC_GYM },
  { id: 'home', label: 'Home equipment', detail: 'Dumbbells, kettlebells, bands, pull-up bar', set: HOME_EQUIPMENT },
] as const;

const same = (a: readonly Equipment[], b: readonly Equipment[]) => a.length === b.length && a.every((x) => b.includes(x));

export default function EquipmentStep() {
  const { draft, update } = useDraft();
  const preset = PRESETS.find((p) => same(draft.equipment, p.set))?.id ?? null;
  const [custom, setCustom] = useState(preset === null && draft.equipment.length > 1);
  const has = (e: Equipment) => draft.equipment.includes(e);
  const toggle = (e: Equipment) => update({ equipment: has(e) ? draft.equipment.filter((x) => x !== e) : [...draft.equipment, e] });
  return (
    <OnboardingFrame step="equipment" title="Available equipment" subtitle="Bodyweight always counts. You can change this later."
      cta="Continue" onNext={() => router.push('/days')}>
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
        {PRESETS.map((p) => (
          <OptionRow key={p.id} label={p.label} detail={p.detail} selected={!custom && preset === p.id}
            onPress={() => { setCustom(false); update({ equipment: [...p.set] }); }} />
        ))}
        <OptionRow label="Custom equipment selection" detail="Pick exactly what you have" selected={custom} onPress={() => setCustom(true)} />
      </View>
      {custom ? (
        <View style={styles.chips}>
          {EQUIPMENT.map((e) => <Chip key={e.value} label={e.label} selected={has(e.value)} onPress={() => toggle(e.value)} />)}
        </View>
      ) : null}
      {custom && draft.equipment.filter((e) => e !== 'bodyweight').length === 0 ? (
        <T variant="footnote" color={color.textMuted}>No problem — every session works with bodyweight alone.</T>
      ) : null}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } });
