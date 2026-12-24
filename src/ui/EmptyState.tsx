// One empty state for the whole app (design polish Part 4): illustration, one coach-voice line, optional action.
// Dynamic Type: the line wraps and never clips; the illustration shrinks as text grows. The art is decorative.
// Motion: fades in once (none under Reduce Motion).
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { Button } from './Button';
import { Illustration, type IllustrationName } from './illustrations';
import { DURATION } from './motion';
import { T } from './Text';
import { useSport } from './useSport';
import { color, space } from './theme';

interface Props {
  illustration: IllustrationName;
  title?: string;
  line: string;
  action?: { label: string; onPress: () => void; kind?: 'primary' | 'secondary' };
  /** Smaller art for in-card use (charts, settings rows). */
  compact?: boolean;
}

export function EmptyState({ illustration, title, line, action, compact = false }: Props) {
  const { fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const { sport } = useSport(); // per-sport art when the sport has its own drawing for this state
  const base = compact ? 72 : 112;
  const size = Math.round(base / Math.min(2, Math.max(1, fontScale)));
  return (
    <Animated.View entering={reduced ? undefined : FadeIn.duration(DURATION.medium)}
      style={{ alignItems: 'center', gap: space.md, paddingVertical: compact ? space.sm : space.lg }}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Illustration name={illustration} size={size} variant={sport.theme.illustrationId} />
      </View>
      {title ? <T variant="title3" center accessibilityRole="header">{title}</T> : null}
      <T variant={compact ? 'footnote' : 'callout'} color={color.textMuted} center>{line}</T>
      {action ? <Button label={action.label} kind={action.kind ?? 'secondary'} size="md" onPress={action.onPress} /> : null}
    </Animated.View>
  );
}
