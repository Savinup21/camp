// A number that counts up once on the UI thread (design polish Part 1: summary stats). Never delays anything:
// the final value is the accessible label from the first frame. Reduce Motion (or animate=false): the plain number.
import { useEffect } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { DURATION } from './motion';
import { T } from './Text';
import { color, type } from './theme';

const AnimatedInput = Animated.createAnimatedComponent(TextInput);

export function CountUp({ value, animate = true }: { value: number; animate?: boolean }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(animate && !reduced ? 0 : value);
  useEffect(() => {
    if (animate && !reduced) v.value = withTiming(value, { duration: DURATION.max, easing: Easing.out(Easing.cubic) });
    else v.value = value;
  }, [value, animate, reduced, v]);
  const props = useAnimatedProps(() => ({ text: String(Math.round(v.value)), defaultValue: String(Math.round(v.value)) }) as never);
  if (!animate || reduced) return <T variant="title" tabular>{value}</T>;
  return (
    <AnimatedInput
      editable={false} underlineColorAndroid="transparent" animatedProps={props}
      accessibilityLabel={String(value)} style={[styles.text, type.title, { color: color.text }]}
    />
  );
}

const styles = StyleSheet.create({ text: { padding: 0, fontVariant: ['tabular-nums'] } });
