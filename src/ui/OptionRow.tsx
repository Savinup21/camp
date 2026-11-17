// Big single-choice row (radio). 64pt tall, whole row tappable.
import { View } from 'react-native';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, radius, space, themed, LINE } from './theme';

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
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="headline">{label}</T>
        {detail ? <T variant="footnote" color={color.textMuted}>{detail}</T> : null}
      </View>
      <View style={[styles.radio, selected ? styles.radioOn : null]}>
        {selected ? <Icon name="checkmark" size={13} color={color.onAccent} weight="bold" /> : null}
      </View>
    </Pressy>
  );
}

const styles = themed(() => ({
  row: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg,
    paddingVertical: space.md, borderRadius: radius.md, backgroundColor: 'transparent',
    borderWidth: LINE, borderColor: color.borderStrong,
  },
  on: { borderColor: color.accent },
  radio: { width: 22, height: 22, borderRadius: radius.sm, borderWidth: 2, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: color.accent, borderColor: color.accent },
}));
