// "Do you lift already?" (shadow brief §4). A picture of what they do NOW — diagnostic, never binding:
// it feeds the shadow reveal on `building` and is never an input to the planner (plannerIsolation.test.ts).
// Under fifteen seconds: tap days, optionally flag heavy legs, go. Skippable from the first frame.
import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { track } from '../../src/analytics/track';
import type { Weekday } from '../../src/engine/types';
import { useDraft } from '../../src/state/onboarding';
import {
  finalizePrior, HEAVY_LEGS_HINT, priorLiftingProps, priorRowLabel, priorSubtitle, priorSummary, togglePriorDay, togglePriorHeavy,
} from '../../src/state/priorLifting';
import { haptic } from '../../src/ui/haptics';
import { Icon } from '../../src/ui/Icon';
import { DAY_SHORT } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { Pressy } from '../../src/ui/Pressy';
import { T } from '../../src/ui/Text';
import { color, motion, onTint, radius, space, themed } from '../../src/ui/theme';

const layout = LinearTransition.duration(200).easing(motion.easeOut);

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
              <Pressy
                onPress={() => { haptic.commit(); update({ priorLifting: togglePriorDay(prior, day) }); }}
                accessibilityRole="button"
                accessibilityLabel={priorRowLabel(label, entry)}
                style={styles.rowHead}
                scaleTo={0.99}
              >
                <T variant="headline" style={styles.day} color={entry ? color.text : color.textFaint}>{label}</T>
                <View style={styles.middle}>
                  {entry ? (
                    <View style={styles.liftPill}>
                      <Icon name="checkmark" size={14} color={onTint(color.accent)} />
                      <T variant="footnote" color={onTint(color.accent)} style={{ fontWeight: '600' }}>Lifting</T>
                    </View>
                  ) : <T variant="subhead" color={color.textFaint}>Tap if you lift</T>}
                </View>
                {entry ? (
                  <Animated.View entering={FadeIn.duration(motion.small).easing(motion.easeOut)} exiting={FadeOut.duration(120)}>
                    <Pressy
                      onPress={() => { haptic.select(); update({ priorLifting: togglePriorHeavy(prior, day) }); }}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: entry.heavyLegs }}
                      accessibilityLabel={`Heavy legs on ${label}`}
                      style={[styles.heavy, entry.heavyLegs ? styles.heavyOn : null]}
                    >
                      <T variant="footnote" color={entry.heavyLegs ? onTint(color.accent) : color.textMuted} style={{ fontWeight: '600' }}>
                        Heavy legs
                      </T>
                    </Pressy>
                  </Animated.View>
                ) : null}
              </Pressy>
            </Animated.View>
          );
        })}
        <T variant="footnote" color={color.textMuted} style={{ paddingTop: space.xs }}>
          {marked ? priorSummary(prior) : 'Nothing marked — that’s fine too.'}
        </T>
        <T variant="footnote" color={color.textMuted}>{HEAVY_LEGS_HINT}</T>
      </View>
    </OnboardingFrame>
  );
}

const styles = themed(() => ({
  row: { backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, overflow: 'hidden' },
  rowOn: { borderColor: color.accent },
  rowHead: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, paddingRight: space.sm, gap: space.md },
  day: { minWidth: 40 },
  middle: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', paddingVertical: space.sm },
  liftPill: {
    minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md,
    borderRadius: radius.pill, backgroundColor: color.accent,
  },
  heavy: {
    minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1.5, borderColor: color.border,
    justifyContent: 'center', backgroundColor: color.surfaceRaised,
  },
  heavyOn: { backgroundColor: color.accent, borderColor: color.accent },
}));
