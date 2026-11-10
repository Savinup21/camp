// Calorie ring — FormX's MetricRing (D11) in Camp tokens. Static: no animation (seen every visit).
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { T } from '../Text';
import { color } from '../theme';

const polar = (cx: number, cy: number, r: number, deg: number) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
};
function arc(cx: number, cy: number, r: number, pct: number): string {
  const p = Math.max(0.001, Math.min(0.9999, pct));
  const end = polar(cx, cy, r, p * 360);
  const start = polar(cx, cy, r, 0);
  return `M${start.x} ${start.y} A${r} ${r} 0 ${p > 0.5 ? 1 : 0} 1 ${end.x} ${end.y}`;
}

export function Ring({ fraction, label, sub, size = 148, stroke = 12, tint = color.accent, accessibilityLabel }: {
  fraction: number; label: string; sub: string; size?: number; stroke?: number; tint?: string; accessibilityLabel: string;
}) {
  const c = size / 2;
  const r = c - stroke / 2 - 2;
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke={color.surfaceRaised} strokeWidth={stroke} fill="none" />
        {fraction > 0 ? <Path d={arc(c, c, r, fraction)} stroke={tint} strokeWidth={stroke} fill="none" strokeLinecap="round" /> : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <T variant="title" tabular>{label}</T>
        <T variant="caption" color={color.textMuted}>{sub}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
