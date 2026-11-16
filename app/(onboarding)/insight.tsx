import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion, FadeIn } from 'react-native-reanimated';
import type { Weekday } from '../../src/engine';
import { useDraft } from '../../src/state/onboarding';
import { insightFor } from '../../src/state/onboardingCopy';
import { Card } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { DAY_SHORT } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { T } from '../../src/ui/Text';
import { color, motion, radius, space, themed } from '../../src/ui/theme';

const DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export default function InsightStep() {
  const { draft } = useDraft();
  const reduced = useReducedMotion();
  const ins = insightFor(draft);
  const trains = new Set(draft.sportSessions.map((s) => s.weekday));
  return (
    <OnboardingFrame step="insight" title={ins.title} cta="Makes sense" onNext={() => router.push('/experience')}>
      {draft.sportSessions.length > 0 ? (
        <View style={styles.strip} accessibilityLabel={`Hard days: ${ins.hard.map((d) => DAY_SHORT[d]).join(', ') || 'none'}`}>
          {DAYS.map((d, i) => {
            const hard = ins.hard.includes(d);
            const guard = !hard && ins.protect.includes(d);
            return (
              <Animated.View key={d} entering={(reduced ? FadeIn : FadeInDown).delay(i * 50).duration(220).easing(motion.easeOut)}
                style={[styles.day, hard ? styles.hard : guard ? styles.guard : trains.has(d) ? styles.train : null]}>
                <T variant="caption" color={hard ? color.bg : color.textMuted}>{DAY_SHORT[d]}</T>
                {hard ? <Icon name="flame.fill" size={14} color={color.bg} /> : guard ? <Icon name="shield.fill" size={14} color={color.accent} /> : <View style={{ height: 14 }} />}
              </Animated.View>
            );
          })}
        </View>
      ) : null}
      {ins.hard.length > 0 ? (
        <View style={styles.legend}>
          <View style={styles.key}><Icon name="flame.fill" size={12} color={color.accent} /><T variant="caption" color={color.textMuted}>Hard training</T></View>
          <View style={styles.key}><Icon name="shield.fill" size={12} color={color.accent} /><T variant="caption" color={color.textMuted}>No heavy legs</T></View>
        </View>
      ) : null}
      <Card style={{ gap: space.sm }}>
        <T variant="callout">{ins.body}</T>
      </Card>
    </OnboardingFrame>
  );
}

const styles = themed(() => ({
  strip: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: space.sm, borderRadius: radius.sm, backgroundColor: color.surface },
  train: { borderWidth: 1, borderColor: color.border },
  hard: { backgroundColor: color.accent },
  guard: { borderWidth: 1, borderColor: color.accent },
  legend: { flexDirection: 'row', gap: space.lg },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
}));
