// "Do you lift already?" (shadow brief §4, fatigue groups §3.7). A picture of what they do NOW — diagnostic, never
// binding: it feeds the shadow reveal on `building` and is never an input to the planner (plannerIsolation.test.ts).
// Quick: tap a day, pick what it was (legs / push / pull / full body), switch on Heavy for hard days (off by
// default, so we never claim a conflict they didn't tell us about). Skippable from the first frame.
import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { track } from '../../src/analytics/track';
import type { PriorDayType, Weekday } from '../../src/engine/types';
import { useDraft } from '../../src/state/onboarding';
import {
  finalizePrior, HEAVY_HINT, PRIOR_TYPE_LABEL, priorLiftingProps, priorRowLabel, priorSubtitle, priorSummary, setPriorType,
  togglePriorDay, togglePriorHeavy,
} from '../../src/state/priorLifting';
import { Segmented } from '../../src/ui/controls';
import { haptics } from '../../src/ui/haptics';
import { Icon } from '../../src/ui/Icon';
import { DAY_SHORT } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { Pressy } from '../../src/ui/Pressy';
import { T } from '../../src/ui/Text';
import { color, LINE, motion, onTint, radius, space, themed } from '../../src/ui/theme';

const layout = LinearTransition.duration(200).easing(motion.easeOut);
const TYPES: { value: PriorDayType; label: string }[] = [
  { value: 'legs', label: 'Legs' }, { value: 'push', label: 'Push' }, { value: 'pull', label: 'Pull' }, { value: 'full', label: 'Full' },
];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function LiftingStep() {
  const { draft, update } = useDraft();
  const prior = draft.priorLifting ?? [];
  const next = () => router.push('/fight');
  const skip = () => { track('onboarding_prior_lifting', priorLiftingProps(null)); update({ priorLifting: null }); next(); };
  const marked = prior.length > 0;

  return (
    <OnboardingFrame
      step="lifting"
      title="Do you lift already?"
      subtitle={priorSubtitle(draft.sport)}
      skip={{ label: 'Skip', onPress: skip }}
      cta={marked ? 'Continue' : 'I don’t lift yet'}
      onNext={marked ? () => {
        track('onboarding_prior_lifting', priorLiftingProps(prior));
        update({ priorLifting: finalizePrior(prior) });
        next();
      } : skip}
    >
      <View style={{ gap: space.sm }}>
        {DAY_SHORT.map((label, i) => {
          const day = i as Weekday;
          const entry = prior.find((p) => p.day === day);
          return (
            <Animated.View key={label} layout={layout} style={[styles.row, entry ? styles.rowOn : null]}>
              <View style={styles.rowHead}>
                <Pressy
                  onPress={() => { haptics.commit(); update({ priorLifting: togglePriorDay(prior, day) }); }}
                  accessibilityRole="button"
                  accessibilityLabel={priorRowLabel(label, entry)}
                  style={styles.dayPress}
                  scaleTo={0.99}
                >
                  <T variant="headline" style={styles.day} color={entry ? color.text : color.textFaint}>{label}</T>
                  {entry ? (
                    <View style={styles.liftPill}>
                      <Icon name="checkmark" size={14} color={onTint(color.accent)} />
                      <T variant="footnote" color={onTint(color.accent)} style={{ fontWeight: '600' }}>{cap(PRIOR_TYPE_LABEL[entry.type])}</T>
                    </View>
                  ) : <T variant="subhead" color={color.textFaint}>Tap if you lift</T>}
                </Pressy>
                {entry ? (
                  <Animated.View entering={FadeIn.duration(motion.small).easing(motion.easeOut)} exiting={FadeOut.duration(120)}>
                    <Pressy
                      onPress={() => { haptics.select(); update({ priorLifting: togglePriorHeavy(prior, day) }); }}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: entry.heavy }}
                      accessibilityLabel={`Heavy on ${label}`}
                      style={[styles.heavy, entry.heavy ? styles.heavyOn : null]}
                    >
                      <T variant="footnote" color={entry.heavy ? onTint(color.accent) : color.textMuted} style={{ fontWeight: '600' }}>Heavy</T>
                    </Pressy>
                  </Animated.View>
                ) : null}
              </View>
              {entry ? (
                <Animated.View entering={FadeIn.duration(motion.small).easing(motion.easeOut)} exiting={FadeOut.duration(120)} style={styles.types}>
                  <Segmented
                    options={TYPES.map((t) => ({ ...t, a11yLabel: `${t.label} on ${label}` }))}
                    value={entry.type}
                    onChange={(v) => update({ priorLifting: setPriorType(prior, day, v) })}
                  />
                </Animated.View>
              ) : null}
            </Animated.View>
          );
        })}
        <T variant="footnote" color={color.textMuted} style={{ paddingTop: space.xs }}>
          {marked ? priorSummary(prior) : 'Nothing marked — that’s fine too.'}
        </T>
        <T variant="footnote" color={color.textMuted}>{HEAVY_HINT}</T>
      </View>
    </OnboardingFrame>
  );
}

const styles = themed(() => ({
  row: { borderRadius: radius.md, borderWidth: LINE, borderColor: 'transparent', backgroundColor: color.surface, overflow: 'hidden' },
  rowOn: { borderColor: color.accent, backgroundColor: color.surface },
  rowHead: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingRight: space.sm, gap: space.sm },
  dayPress: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg },
  day: { minWidth: 40 },
  liftPill: {
    minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.sm,
    borderRadius: radius.pill, backgroundColor: color.accent,
  },
  heavy: {
    minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: LINE, borderColor: color.borderStrong,
    justifyContent: 'center',
  },
  heavyOn: { backgroundColor: color.accent, borderColor: color.accent },
  types: { paddingHorizontal: space.md, paddingBottom: space.md },
}));
