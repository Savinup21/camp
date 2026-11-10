import type { SFSymbol } from 'expo-symbols';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, radius, space } from './theme';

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

const BG: Record<Kind, string> = { primary: color.accent, secondary: color.surfaceRaised, ghost: 'transparent', danger: 'transparent' };
const BG_PRESSED: Record<Kind, string> = { primary: color.accentPressed, secondary: color.surfacePressed, ghost: color.surface, danger: color.surface };
const FG: Record<Kind, string> = { primary: color.onAccent, secondary: color.text, ghost: color.textMuted, danger: color.danger };

export function Button({ label, onPress, kind = 'primary', size = 'lg', icon, disabled, loading, style, accessibilityHint }: Props) {
  return (
    <Pressy
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={[styles.base, { backgroundColor: BG[kind], minHeight: size === 'lg' ? 56 : 44 }, style]}
      pressedStyle={{ backgroundColor: BG_PRESSED[kind] }}
    >
      {loading ? (
        <ActivityIndicator color={FG[kind]} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={18} color={FG[kind]} /> : null}
          <T variant="headline" color={FG[kind]}>{label}</T>
        </View>
      )}
    </Pressy>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
