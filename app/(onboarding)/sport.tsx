import { setSportTheme, sportThemeChanges } from '../../src/ui/theme';
import { router } from 'expo-router';
import { useRef } from 'react';
import { track } from '../../src/analytics/track';
import { type SportId } from '../../src/sports';
import { useDraft } from '../../src/state/onboarding';
import { sportEcho } from '../../src/state/onboardingCopy';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { SportList } from '../../src/ui/SportList';
import { T } from '../../src/ui/Text';
import { color } from '../../src/ui/theme';
import { DeletedNote, ReturningSignIn } from '../../src/ui/WelcomeBack';

/** Single question → a tap answers and moves on (after a beat so the selection registers). */
export const ADVANCE_MS = 280;

/**
 * The first screen (all-sports Part 2): pick the sport, so Welcome and everything after it speak that sport.
 * Only sports this build offers (production list in production, every config in TestFlight), grouped by family.
 */
export default function SportStep() {
  const { draft, update, saveStepNow } = useDraft();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pick = (sport: SportId) => {
    update({ sport });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      track('sport_selected', { sport, source: 'onboarding' });
      // The sport's accent applies from here. Re-colouring re-mounts onboarding, so save the next step first:
      // onboarding then resumes straight on Welcome (same hand-off as the colours step).
      if (!sportThemeChanges(sport)) { setSportTheme(sport); router.push('/welcome'); return; }
      void saveStepNow('welcome').then(() => setSportTheme(sport));
    }, ADVANCE_MS);
  };
  const echo = sportEcho(draft.sport);
  return (
    <OnboardingFrame step="sport" title="What do you train?" subtitle="Pick your main sport. Camp plans your lifting around it." below={<ReturningSignIn />}>
      <DeletedNote />
      <SportList selected={draft.sport} onPick={pick} />
      {echo ? <T variant="footnote" color={color.textMuted} accessibilityLiveRegion="polite">{echo}</T> : null}
    </OnboardingFrame>
  );
}
