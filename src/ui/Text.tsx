import { Text as RNText, type TextProps } from 'react-native';
import { color as palette, type } from './theme';

export type Variant = keyof typeof type;

interface Props extends TextProps {
  variant?: Variant;
  color?: string;
  /** Tabular figures so numbers don't jitter as they change. */
  tabular?: boolean;
  center?: boolean;
}

export function T({ variant = 'body', color = palette.text, tabular, center, style, ...rest }: Props) {
  const uppercase = variant === 'eyebrow';
  return (
    <RNText
      {...rest}
      style={[
        type[variant],
        { color },
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        center ? { textAlign: 'center' } : null,
        uppercase ? { textTransform: 'uppercase' } : null,
        style,
      ]}
    />
  );
}
