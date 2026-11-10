// "Building your week…" → the real generated week → start.
// Motion: a short staggered checklist (rare, first-run → delight budget), then the week fades in.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { track } from '../../src/analytics/track';
import { addDays, daysBetween, generateWeek, startOfWeek } from '../../src/engine';
import { Segmented } from '../../src/ui/controls';
import { localToday } from '../../src/lib/ids';
import { shortDate } from '../../src/ui/labels';
import { useApp } from '../../src/state/AppData';
import { draftToResult } from '../../src/state/draftToProfile';
import { useDraft } from '../../src/state/onboarding';
import { Icon } from '../../src/ui/Icon';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { T } from '../../src/ui/Text';
import { color, motion, space } from '../../src/ui/theme';
import { WeekView } from '../../src/ui/WeekView';

const STEPS_COPY = ['Reading your training week', 'Keeping heavy legs away from hard days', 'Locking in your sessions'];
const STAGGER = 280;

export default function Building() {
  const { draft, update } = useDraft();
  const { actions } = useApp();
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = localToday();
  const result = useMemo(() => draftToResult(draft, today), [draft, today]);
  const start = result.profile.planStartDate;
  const weekStart = startOfWeek(start);
  const sessions = useMemo(
    () => generateWeek({ profile: result.profile, sportSessions: result.sport, ...(result.camp ? { camp: result.camp } : {}), logs: [], weekStart, planStartDate: start }),
    [result, weekStart, start],
  );

  useEffect(() => {
    const t = setTimeout(() => setReady(true), reduced ? 300 : STAGGER * STEPS_COPY.length + 350);
    return () => clearTimeout(t);
  }, [reduced]);

  const begin = async () => {
    setSaving(true);
    setError(null);
    try {
      track('onboarding_completed', { sport: result.profile.sport, days: result.profile.liftingDaysPerWeek, goal: result.profile.goal ?? 'all_round', split: result.profile.split ?? 'recommended', camp: !!result.camp });
      if (result.camp) track('camp_created', { weeksOut: Math.ceil(daysBetween(today, result.camp.eventDate) / 7) });
      await actions.completeOnboarding(result); // route guard swaps to the app; Today then shows the paywall once
    } catch (e) {
      setSaving(false);
      setError(e instanceof Error ? e.message : 'Something went wrong saving your plan.');
    }
  };

  return (
    <OnboardingFrame
      step="building"
      title={ready ? 'Your week' : 'Building your week…'}
      subtitle={ready ? (start > today ? `Starts ${shortDate(start)}. ${sessions.length} lifting sessions placed around your training.` : `${sessions.length} lifting session${sessions.length === 1 ? '' : 's'} left this week, placed around your training.`) : undefined}
      cta="Start training"
      ctaDisabled={!ready}
      ctaLoading={saving}
      onNext={begin}
      below={error ? <T variant="footnote" color={color.danger} center>{error}</T> : undefined}
    >
      {!ready ? (
        <View style={styles.list}>
          {STEPS_COPY.map((s, i) => (
            <Animated.View key={s} entering={(reduced ? FadeIn : FadeInDown).delay(i * STAGGER).duration(260).easing(motion.easeOut)} style={styles.item}>
              <Icon name="checkmark.circle.fill" size={20} color={color.accent} />
              <T variant="callout">{s}</T>
            </Animated.View>
          ))}
        </View>
      ) : (
        <Animated.View entering={FadeIn.duration(240).easing(motion.easeOut)} style={{ gap: space.lg }}>
          <StartChoice today={today} value={start} onChange={(s) => update({ startDate: s === today ? null : s })} />
          <WeekView weekStart={weekStart} sessions={sessions} sport={result.sport} profile={result.profile} today={today} />
        </Animated.View>
      )}
    </OnboardingFrame>
  );
}

/** When the plan starts: today, tomorrow, or next Monday (a full first week). */
function StartChoice({ today, value, onChange }: { today: string; value: string; onChange: (date: string) => void }) {
  const tomorrow = addDays(today, 1);
  const monday = addDays(startOfWeek(today), 7);
  const options = [
    { value: today, label: 'Today' },
    ...(tomorrow !== monday ? [{ value: tomorrow, label: 'Tomorrow' }] : []),
    { value: monday, label: `Next week · ${shortDate(monday)}` },
  ];
  const daysLeft = daysBetween(today, monday);
  const hint = value === monday
    ? 'A full first week, starting Monday.'
    : daysLeft <= 3
      ? `Only ${daysLeft} day${daysLeft === 1 ? '' : 's'} left this week — next week gives you a full first week.`
      : value === today ? 'Your first session can be today.' : 'Your plan starts tomorrow.';
  return (
    <View style={{ gap: space.sm }}>
      <T variant="headline">When do you want to start?</T>
      <Segmented options={options} value={options.some((o) => o.value === value) ? value : today} onChange={onChange} />
      <T variant="footnote" color={color.textMuted}>{hint}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.lg, paddingTop: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
