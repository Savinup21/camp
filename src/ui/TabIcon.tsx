// Tab bar icon (design polish Part 3): outline when idle → filled when selected, with a short scale spring.
// The tab's own label carries the meaning for VoiceOver; the icon is decorative. Reduce Motion: no scale.
import { useEffect } from 'react';
import type { ColorValue } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from './Icon';
import { ICON_SIZE, TAB_ICONS } from './icons';
import { SPRING } from './motion';

export function TabIcon({ tab, focused, color }: { tab: keyof typeof TAB_ICONS; focused: boolean; color: ColorValue }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (focused && !reduced) scale.value = withSequence(withTiming(0.86, { duration: 70 }), withSpring(1, SPRING.snappy));
  }, [focused, reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const pair = TAB_ICONS[tab];
  return (
    <Animated.View style={style} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Icon name={focused ? pair.filled : pair.outline} size={ICON_SIZE.tab} color={color} weight={focused ? 'semibold' : 'regular'} />
    </Animated.View>
  );
}
