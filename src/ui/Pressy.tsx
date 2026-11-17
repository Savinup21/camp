// Pressable with press-in feedback: scale 0.97 over 120ms, strong ease-out.
// A Reanimated CSS transition (state-driven, no gesture) — cheapest correct tool.
// Reduced motion: no scale, a gentle opacity dip instead.
import { PRESS_SCALE } from './motion';
import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { motion } from './theme';

const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

interface Props extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  /** Styles applied while pressed (e.g. background change). */
  pressedStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
  children: ReactNode;
}

export function Pressy({ style, pressedStyle, scaleTo = PRESS_SCALE, children, hitSlop = 8, ...rest }: Props) {
  const reduced = useReducedMotion();
  return (
    <Pressable hitSlop={hitSlop} pressRetentionOffset={16} {...rest}>
      {({ pressed }) => (
        <Animated.View
          style={[
            style,
            pressed ? pressedStyle : null,
            {
              transform: [{ scale: pressed && !reduced ? scaleTo : 1 }],
              opacity: pressed && reduced ? 0.7 : rest.disabled ? 0.4 : 1,
              transitionProperty: ['transform', 'opacity'],
              transitionDuration: motion.press,
              transitionTimingFunction: EASE_OUT,
            },
          ]}
        >
          {children}
        </Animated.View>
      )}
    </Pressable>
  );
}
