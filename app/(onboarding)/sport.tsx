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
      // onboarding then resumes straight on the schedule step.
      if (!sportThemeChanges(sport)) { setSportTheme(sport); router.push('/schedule'); return; }
      void saveStepNow('schedule').then(() => setSportTheme(sport));
    }, ADVANCE_MS);
  };
  const echo = sportEcho(draft.sport);
  return (
    <OnboardingFrame step="sport" title="Your sport comes first. Your lifting follows." subtitle="Pick your main sport. Camp organizes your strength training around it."
      below={<><ReturningSignIn /><T variant="caption" color={color.textFaint} center>General fitness guidance, not medical advice. Not a replacement for a qualified coach.</T></>}>
      <DeletedNote />
      <SportList selected={draft.sport} onPick={pick} />
      {echo ? <T variant="footnote" color={color.textMuted} accessibilityLiveRegion="polite">{echo}</T> : null}
    </OnboardingFrame>
  );
}
