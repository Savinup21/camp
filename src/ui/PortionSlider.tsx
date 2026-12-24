// Portion slider (FormX's draft plate): drag to set grams, snapping to 5 g. The thumb tracks the finger on the UI
// thread; grams update in steps with a light tick. VoiceOver: adjustable, swipe up/down = ±5 g.
import { useEffect } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { haptics } from './haptics';
import { color, radius, themed } from './theme';

const THUMB = 26;

export function PortionSlider({ value, min, max, step, onChange, label }: {
  value: number; min: number; max: number; step: number; onChange: (grams: number) => void; label: string;
}) {
  const width = useSharedValue(1);
  const pct = useSharedValue(0);
  const start = useSharedValue(0);
  const last = useSharedValue(value);
  const span = Math.max(1, max - min);
  useEffect(() => { pct.value = Math.max(0, Math.min(1, (value - min) / span)); last.value = value; }, [value, min, span, pct, last]);

  const emit = (g: number) => { haptics.select(); onChange(g); };
  const toGrams = (p: number) => {
    'worklet';
    const raw = min + p * span;
    return Math.max(min, Math.min(max, Math.round(raw / step) * step));
  };
  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onBegin(() => { start.value = pct.value; })
    .onUpdate((e) => {
      const p = Math.max(0, Math.min(1, start.value + e.translationX / width.value));
      pct.value = p;
      const g = toGrams(p);
      if (g !== last.value) { last.value = g; runOnJS(emit)(g); }
    });
  const tap = Gesture.Tap().onEnd((e) => {
    const p = Math.max(0, Math.min(1, e.x / width.value));
    pct.value = p;
    const g = toGrams(p);
    if (g !== last.value) { last.value = g; runOnJS(emit)(g); }
  });
  const fill = useAnimatedStyle(() => ({ width: `${pct.value * 100}%` }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: pct.value * width.value - THUMB / 2 }] }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
      <View
        style={styles.hit}
        onLayout={(e: LayoutChangeEvent) => { width.value = Math.max(1, e.nativeEvent.layout.width); }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: `${value} grams` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + step));
          if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - step));
        }}
      >
        <View style={styles.track}>
          <Animated.View style={[styles.fill, fill]} />
        </View>
        <Animated.View style={[styles.thumb, thumb]} pointerEvents="none" />
      </View>
    </GestureDetector>
  );
}

const styles = themed(() => ({
  hit: { height: 44, justifyContent: 'center' },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: color.accent },
  thumb: {
    position: 'absolute', left: 0, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: color.text,
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
}));
