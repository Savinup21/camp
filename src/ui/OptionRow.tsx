// Big single-choice card (radio), FormX look: filled card, 1.5pt border, accent border + tint when picked.
import { View } from 'react-native';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, radius, space, themed } from './theme';

interface Props {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}

export function OptionRow({ label, detail, selected, onPress }: Props) {
  return (
    <Pressy
      onPress={() => { if (!selected) haptics.select(); onPress(); }}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      style={[styles.row, selected ? styles.on : null]}
      pressedStyle={{ backgroundColor: color.surfacePressed }}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <T style={[styles.label, selected ? { color: color.text } : null]}>{label}</T>
        {detail ? <T variant="footnote" color={selected ? color.textMuted : color.textFaint}>{detail}</T> : null}
      </View>
      <View style={[styles.radio, selected ? styles.radioOn : null]}>
        {selected ? <Icon name="checkmark" size={13} color={color.onAccent} weight="bold" /> : null}
      </View>
    </Pressy>
  );
}

const styles = themed(() => ({
  row: {
    minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 20,
    paddingVertical: 18, borderRadius: 16, backgroundColor: color.surface,
    borderWidth: 1.5, borderColor: color.border,
  },
  on: { borderColor: color.accent, backgroundColor: color.surfaceRaised },
  label: { fontSize: 18, lineHeight: 23, fontWeight: '700', color: color.textMuted },
  radio: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: 2, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: color.accent, borderColor: color.accent },
}));
