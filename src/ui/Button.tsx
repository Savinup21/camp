import type { SFSymbol } from 'expo-symbols';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, radius, space, LINE } from './theme';

type Kind = 'primary' | 'secondary' | 'ghost' | 'danger';

interface Props {
  label: string;
  onPress: () => void;
  kind?: Kind;
  size?: 'lg' | 'md';
  icon?: SFSymbol;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

// Style B (D30): solid accent primary, outlined secondary, bold caps on both. Read at render so they follow the palette.
const BG = (k: Kind): string => (k === 'primary' ? color.accent : 'transparent');
const BG_PRESSED = (k: Kind): string => (k === 'primary' ? color.accentPressed : color.surfacePressed);
const FG = (k: Kind): string => ({ primary: color.onAccent, secondary: color.text, ghost: color.textMuted, danger: color.danger })[k];
const CAPS = (k: Kind) => k === 'primary' || k === 'secondary';

export function Button({ label, onPress, kind = 'primary', size = 'lg', icon, disabled, loading, style, accessibilityHint }: Props) {
  return (
    <Pressy
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={[styles.base, { backgroundColor: BG(kind), minHeight: size === 'lg' ? 56 : 44 }, kind === 'secondary' ? styles.outline : null, style]}
      pressedStyle={{ backgroundColor: BG_PRESSED(kind) }}
    >
      {loading ? (
        <ActivityIndicator color={FG(kind)} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={18} color={FG(kind)} /> : null}
          {/* Large text: caps labels wrap to two centred lines, shrink a little before that, and stop growing past
              1.6× (XXL is ~1.35×, so XXL is fully honoured; only the accessibility sizes are capped). */}
          <T variant="headline" color={FG(kind)} style={[styles.label, CAPS(kind) ? [styles.caps, size === 'lg' ? null : styles.capsSm] : null]}
            numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={CAPS(kind) ? 1.6 : undefined}>
            {label}
          </T>
        </View>
      )}
    </Pressy>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, maxWidth: '100%' },
  outline: { borderWidth: LINE, borderColor: color.text },
  label: { flexShrink: 1, textAlign: 'center' },
  caps: { fontWeight: '800', fontSize: 16, letterSpacing: 1, textTransform: 'uppercase' },
  capsSm: { fontSize: 14 },
});
