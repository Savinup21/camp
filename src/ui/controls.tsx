// Small selection controls: Chip, Segmented, Stepper, ProgressBar, Card, Pill, Radio.
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, radius, space, TAP, themed, LINE, onTint } from './theme';

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Selectable chip (multi-select lists, options). */
export function Chip({ label, selected, onPress, tint = color.accent }: { label: string; selected: boolean; onPress: () => void; tint?: string }) {
  return (
    <Pressy
      onPress={() => { haptics.select(); onPress(); }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={[styles.chip, selected ? { backgroundColor: tint, borderColor: tint } : null]}
    >
      <T variant="subhead" color={selected ? onTint(tint) : color.text} style={{ fontWeight: '600' }}>{label}</T>
    </Pressy>
  );
}

export interface SegOption<V extends string | number> {
  value: V; label: string; tint?: string;
  /** VoiceOver / test label when the visible label repeats on screen (e.g. "Push on Wed"). */
  a11yLabel?: string;
}

/** Segmented control: big targets, one haptic per change. No sliding indicator — it's a peer switch. */
export function Segmented<V extends string | number>({
  options, value, onChange, size = 'md',
}: { options: readonly SegOption<V>[]; value: V | null; onChange: (v: V) => void; size?: 'md' | 'lg' }) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        // Style B: the "on" segment is solid text colour (or the option's own tint, e.g. intensity).
        const tint = o.tint ?? color.text;
        const onText = o.tint ? onTint(o.tint) : color.bg;
        return (
          <Pressy
            key={String(o.value)}
            onPress={() => { if (!on) haptics.select(); onChange(o.value); }}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.a11yLabel ?? o.label}
            hitSlop={0}
            style={[styles.segItem, { minHeight: size === 'lg' ? 56 : TAP }, on ? { backgroundColor: tint } : null]}
          >
            <T variant={size === 'lg' ? 'headline' : 'subhead'} color={on ? onText : color.textMuted} style={{ fontWeight: '600' }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {o.label}
            </T>
          </Pressy>
        );
      })}
    </View>
  );
}

/** − value + with 56pt targets. */
export function Stepper({
  value, onChange, step, min = 0, max = 9999, format = String, label,
}: { value: number; onChange: (v: number) => void; step: number; min?: number; max?: number; format?: (v: number) => string; label: string }) {
  const set = (v: number) => {
    const next = Math.min(max, Math.max(min, Math.round(v * 100) / 100));
    if (next !== value) { haptics.select(); onChange(next); }
  };
  return (
    <View style={styles.stepper} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: format(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? step : -step))}>
      <Pressy onPress={() => set(value - step)} style={styles.stepBtn} accessibilityLabel={`Decrease ${label}`} hitSlop={4}>
        <Icon name="minus" size={22} />
      </Pressy>
      <View style={styles.stepValue}>
        <T variant="number" tabular center adjustsFontSizeToFit numberOfLines={1}>{format(value)}</T>
        <T variant="caption" color={color.textMuted} center>{label}</T>
      </View>
      <Pressy onPress={() => set(value + step)} style={styles.stepBtn} accessibilityLabel={`Increase ${label}`} hitSlop={4}>
        <Icon name="plus" size={22} />
      </Pressy>
    </View>
  );
}

/** Progress fill: absolutely positioned, childless → animating width is fine. */
export function ProgressBar({ progress, tint = color.accent }: { progress: number; tint?: string }) {
  const pct = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` as const;
  return (
    <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
      <Animated.View style={[styles.fill, { width: pct, backgroundColor: tint, transitionProperty: 'width', transitionDuration: 240, transitionTimingFunction: EASE_OUT }]} />
    </View>
  );
}

/** Single-choice marker for option rows (paywall plans, colour palettes). The row carries the a11y role. */
export function Radio({ on }: { on: boolean }) {
  return <View style={[styles.radio, on ? styles.radioOn : null]}>{on ? <View style={styles.radioDot} /> : null}</View>;
}

export function Pill({ label, tint, filled = false }: { label: string; tint: string; filled?: boolean }) {
  return (
    <View style={[styles.pill, { borderColor: tint, backgroundColor: filled ? tint : 'transparent' }]}>
      <T variant="caption" color={filled ? onTint(tint) : tint} style={{ fontWeight: '700' }}>{label}</T>
    </View>
  );
}

const styles = themed(() => ({
  // Style B (D30): outlines instead of grey filled boxes.
  card: { backgroundColor: 'transparent', borderRadius: radius.lg, padding: space.lg, borderWidth: LINE, borderColor: color.borderStrong },
  chip: { minHeight: TAP, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: LINE, borderColor: color.borderStrong, justifyContent: 'center' },
  seg: { flexDirection: 'row', backgroundColor: 'transparent', borderWidth: LINE, borderColor: color.borderStrong, borderRadius: radius.md, padding: 3, gap: 3 },
  segItem: { flex: 1, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: LINE, borderColor: color.borderStrong, borderRadius: radius.lg, padding: space.sm },
  stepBtn: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: color.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  stepValue: { flex: 1, paddingHorizontal: space.sm },
  track: { height: 4, borderRadius: 2, backgroundColor: color.surfaceRaised, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2 },
  pill: { paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: LINE, alignSelf: 'flex-start' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: color.textFaint, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: color.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.accent },
}));
