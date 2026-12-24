// Commitment (Duolingo/Noom pledge): say what you're signing up for, hold to commit.
// Motion: one fill while the finger is down (feedback, rare first-run moment). Springs back if let go early.
// Reduced motion → a normal tap commits.
import { eventLabel } from '../../src/sports';
import { sportFill } from '../../src/sports/tokens';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { track } from '../../src/analytics/track';
import { useDraft } from '../../src/state/onboarding';
import { Card } from '../../src/ui/controls';
import { haptics } from '../../src/ui/haptics';
import { Icon } from '../../src/ui/Icon';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { T } from '../../src/ui/Text';
import { color, motion, radius, space, themed } from '../../src/ui/theme';

const HOLD_MS = 1200;

function HoldToCommit({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  const [done, setDone] = useState(false);
  const doneRef = useRef(false);
  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    haptics.success();
    setTimeout(onDone, 350);
  };
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: p.get() }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={reduced ? 'Commit' : 'Hold to commit'}
      accessibilityHint={reduced ? undefined : 'Press and hold'}
      onPress={reduced ? finish : undefined}
      onPressIn={() => {
        if (reduced || doneRef.current) return;
        haptics.select();
        p.set(withTiming(1, { duration: HOLD_MS, easing: Easing.linear }, (ok) => { if (ok) scheduleOnRN(finish); }));
      }}
      onPressOut={() => { if (!reduced && !doneRef.current) p.set(withTiming(0, { duration: 220, easing: motion.easeOut })); }}
      style={styles.hold}
    >
      <Animated.View style={[styles.fill, fill]} />
      <View style={styles.holdLabel}>
        {done ? <Icon name="checkmark" size={18} color={color.bg} weight="bold" /> : null}
        <T variant="headline" style={{ color: done ? color.bg : color.text, fontWeight: '600' }}>
          {done ? 'Committed' : reduced ? 'I’m in' : 'Hold to commit'}
        </T>
      </View>
    </Pressable>
  );
}

export default function CommitStep() {
  const { draft } = useDraft();
  const n = draft.sportSessions.length;
  const lines = [
    `${draft.liftingDaysPerWeek} lifting sessions a week, ${draft.sessionMinutes} min each`,
    n > 0 ? `Planned around your ${n} training session${n === 1 ? '' : 's'}` : 'Planned around your training',
    'A 20-second check-in each day so the plan fits how you feel',
    ...(draft.eventDate ? [sportFill('Building toward your {event}, then a taper', draft.sport, eventLabel(draft.sport, draft.eventType))] : []),
  ];
  return (
    <OnboardingFrame
      step="commit"
      title="Your commitment"
      subtitle="Small and steady beats big and skipped."
      below={<HoldToCommit onDone={() => { track('onboarding_committed', {}); router.push('/account'); }} />}
    >
      <Card style={{ gap: space.md }}>
        {lines.map((l) => (
          <View key={l} style={styles.line}>
            <Icon name="checkmark.circle.fill" size={18} color={color.accent} />
            <T variant="callout" style={{ flex: 1 }}>{l}</T>
          </View>
        ))}
      </Card>
    </OnboardingFrame>
  );
}

const styles = themed(() => ({
  hold: { height: 56, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.accent, overflow: 'hidden', justifyContent: 'center' },
  fill: { ...StyleSheet.absoluteFill, backgroundColor: color.accent, transformOrigin: 'left' },
  holdLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
}));
