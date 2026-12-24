// "Building your week…" → (their week → Camp's week, the shadow reveal) → the real generated week → start → paywall.
// Motion: a short staggered checklist (rare, first-run → delight budget), then the reveal / week fades in.
// The reveal reads the prior lifting schedule for COMPARISON ONLY — the plan below never sees it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { track } from '../../src/analytics/track';
import { addDays, campWeekMarkers, daysBetween, generateWeek, phaseTimeline, startOfWeek } from '../../src/engine';
import { buildingLines } from '../../src/state/onboardingCopy';
import { buildReveal, revealShownProps } from '../../src/state/reveal';
import { RevealPanel } from '../../src/ui/RevealPanel';
import { PhaseTimeline } from '../../src/ui/PhaseTimeline';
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
  const STEPS_COPY = useMemo(() => [...buildingLines(draft, shortDate), 'Locking in your sessions'], [draft]);
  const arc = useMemo(() => (result.camp ? { segments: phaseTimeline(result.camp, {}, today), markers: campWeekMarkers(result.camp, today) } : null), [result, today]);
  const start = result.profile.planStartDate;
  const weekStart = startOfWeek(start);
  const sessions = useMemo(
    () => generateWeek({ profile: result.profile, sportSessions: result.sport, ...(result.camp ? { camp: result.camp } : {}), ...(result.season ? { season: result.season } : {}), logs: [], weekStart, planStartDate: start }),
    [result, weekStart, start],
  );
  // Same seven days on both sides: Camp's FULL week (Mon–Sun) vs. the athlete's current week.
  const reveal = useMemo(() => buildReveal({
    prior: draft.priorLifting,
    campWeek: generateWeek({ profile: result.profile, sportSessions: result.sport, ...(result.camp ? { camp: result.camp } : {}), ...(result.season ? { season: result.season } : {}), logs: [], weekStart, planStartDate: weekStart }),
    sportSessions: result.sport, sport: result.profile.sport, weekStart,
  }), [draft.priorLifting, result, weekStart]);

  // reveal_shown once per visit (the SQL view keeps each install's first only).
  const shownSent = useRef(false);
  useEffect(() => {
    if (!ready || shownSent.current) return;
    shownSent.current = true;
    track('reveal_shown', revealShownProps(reveal));
    // Part 10b: the first generated plan is on screen (views keep each install's first).
    track('first_plan_viewed', { sport: result.profile.sport, sessions: sessions.length, camp: !!result.camp || !!result.season });
  }, [ready, reveal, result, sessions.length]);

  useEffect(() => {
    const t = setTimeout(() => setReady(true), reduced ? 300 : STAGGER * STEPS_COPY.length + 350);
    return () => clearTimeout(t);
  }, [reduced, STEPS_COPY.length]);

  const begin = async () => {
    setSaving(true);
    setError(null);
    try {
      track('onboarding_completed', { sport: result.profile.sport, days: result.profile.liftingDaysPerWeek, goal: result.profile.goal ?? 'all_round', split: result.profile.split ?? 'recommended', camp: !!result.camp || !!result.season });
      if (result.camp) track('camp_created', { weeksOut: Math.ceil(daysBetween(today, result.camp.eventDate) / 7) });
      if (result.season) track('camp_created', { weeksOut: Math.ceil(daysBetween(today, result.season.startDate) / 7), season: true });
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
          {reveal.case !== 'skipped' ? (
            <RevealPanel reveal={reveal} sportSessions={result.sport} sport={result.profile.sport} reducedMotion={reduced}
              onAdvance={(tapped) => track('reveal_interacted', { skippedToEnd: tapped })} />
          ) : null}
          <StartChoice today={today} value={start} onChange={(s) => update({ startDate: s === today ? null : s })} />
          {arc ? (
            <View style={{ gap: space.sm }}>
              <T variant="headline">Your road to {shortDate(result.camp!.eventDate)}</T>
              <PhaseTimeline segments={arc.segments} today={today} markers={arc.markers} />
            </View>
          ) : null}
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
