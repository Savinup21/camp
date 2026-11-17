// The Pro look: one gold treatment for everything that is Pro or leads to Pro — badge, button, card edge.
// Gold on purpose, the same in every palette: "premium" should read the same whatever colours the athlete picked.
import type { SFSymbol } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { radius, space } from './theme';

export const PRO = {
  /** Gradient stops, light → deep. */
  stops: ['#FBE3A1', '#EDBE5B', '#C98F2E'] as const,
  /** Text and icons on gold. */
  ink: '#241703',
  /** Gold for text/lines on the dark app background. */
  text: '#F0C566',
  line: 'rgba(240, 197, 102, 0.55)',
  glow: 'rgba(240, 197, 102, 0.10)',
  pressed: 0.85,
} as const;

let gid = 0;
/** Diagonal gold gradient filling its parent, with the parent's corner radius. */
export function ProGradient({ r = radius.md }: { r?: number }) {
  const [id] = useState(() => `proGold${gid++}`);
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={PRO.stops[0]} />
          <Stop offset="0.5" stopColor={PRO.stops[1]} />
          <Stop offset="1" stopColor={PRO.stops[2]} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" rx={r} ry={r} fill={`url(#${id})`} />
    </Svg>
  );
}

/** A slow light sweep across a gold surface every few seconds. Off with Reduce Motion. */
function Shine() {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduced || !w) return;
    x.value = withRepeat(withSequence(withDelay(2600, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) })), withTiming(0, { duration: 0 })), -1);
  }, [reduced, w, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -80 + x.value * (w + 160) }, { skewX: '-20deg' }] }));
  if (reduced) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: radius.md }]} pointerEvents="none" onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.shine, style]} />
    </View>
  );
}

/** Small gold "PRO" tag. */
export function ProBadge({ size = 'sm', label = 'Pro', icon = 'sparkles' }: { size?: 'sm' | 'md'; label?: string; icon?: SFSymbol }) {
  const md = size === 'md';
  return (
    <View style={[styles.badge, md ? styles.badgeMd : null]} accessibilityLabel={label}>
      <ProGradient r={radius.pill} />
      <Icon name={icon} size={md ? 12 : 9} color={PRO.ink} weight="bold" />
      <T variant="caption" color={PRO.ink} style={[styles.badgeText, md ? { fontSize: 12 } : null]} maxFontSizeMultiplier={1.3}>{label}</T>
    </View>
  );
}

/** Gold call-to-action for anything that opens or buys Pro. */
export function ProButton({ label, onPress, icon = 'sparkles', size = 'lg', disabled, loading, style, accessibilityHint }: {
  label: string; onPress: () => void; icon?: SFSymbol | null; size?: 'lg' | 'md'; disabled?: boolean; loading?: boolean;
  style?: StyleProp<ViewStyle>; accessibilityHint?: string;
}) {
  return (
    <Pressy onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={[styles.button, { minHeight: size === 'lg' ? 56 : 44, opacity: disabled ? 0.5 : 1 }, style]} pressedStyle={{ opacity: PRO.pressed }}>
      <ProGradient />
      {!disabled && !loading ? <Shine /> : null}
      {loading ? <ActivityIndicator color={PRO.ink} /> : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={18} color={PRO.ink} weight="semibold" /> : null}
          <T variant="headline" color={PRO.ink} style={styles.label} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}>{label}</T>
        </View>
      )}
    </Pressy>
  );
}

/** A card with a gold hairline and a faint gold wash: marks a Pro feature or upsell. */
export function ProSurface({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.surface, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden', alignSelf: 'flex-start' },
  badgeMd: { gap: 5, paddingHorizontal: space.sm + 2, paddingVertical: 5 },
  badgeText: { fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', fontSize: 10 },
  button: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, maxWidth: '100%' },
  label: { flexShrink: 1, textAlign: 'center', fontWeight: '700' },
  shine: { position: 'absolute', top: -10, bottom: -10, width: 56, backgroundColor: 'rgba(255,255,255,0.35)' },
  surface: { borderRadius: radius.lg, borderWidth: 1, borderColor: PRO.line, backgroundColor: PRO.glow, padding: space.lg },
});
