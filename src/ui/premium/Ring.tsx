// Calorie ring — FormX's MetricRing (D11) in Camp tokens: soft track, round-capped arc, big number in the middle.
// The arc sweeps to its new value when food is logged (UI thread); still with Reduce Motion.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { T } from '../Text';
import { color } from '../theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function Ring({ fraction, label, sub, size = 148, stroke = 12, tint = color.accent, accessibilityLabel }: {
  fraction: number; label: string; sub: string; size?: number; stroke?: number; tint?: string; accessibilityLabel: string;
}) {
  const reduced = useReducedMotion();
  const c = size / 2;
  const r = c - stroke / 2 - 2;
  const circ = 2 * Math.PI * r;
  const target = Math.max(0, Math.min(1, fraction));
  const shown = useSharedValue(reduced ? target : 0);
  useEffect(() => {
    shown.value = reduced ? target : withTiming(target, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [target, reduced, shown]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - shown.value) }));
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={c} cy={c} r={r} stroke={tint} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`} animatedProps={arc} transform={`rotate(-90 ${c} ${c})`} opacity={target > 0 ? 1 : 0} />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <T variant="title" tabular style={styles.label}>{label}</T>
        <T variant="caption" color={color.textMuted}>{sub}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: '800', letterSpacing: -0.5 },
});
