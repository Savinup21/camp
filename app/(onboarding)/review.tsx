// Camp 2.0 step 7: review your schedule — sport and lifting together, how Camp organizes the week, a one-card
// conflict demo (replaces the shadow reveal), when to start, optional backup. "Start training" saves the plan;
// Today then offers the paywall once (always dismissible, never required).
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { gymRef } from '../../src/analytics/gym';
import { track } from '../../src/analytics/track';
import { useAuth } from '../../src/auth/AuthProvider';
import { addDays, campWeekMarkers, daysBetween, generateWeek, phaseTimeline, startOfWeek } from '../../src/engine';
import { HARD_WORD } from '../../src/engine/copy';
import { localToday } from '../../src/lib/ids';
import { useApp } from '../../src/state/AppData';
import { conflictDemo, type ConflictDemo } from '../../src/state/conflictDemo';
import { draftToResult } from '../../src/state/draftToProfile';
import { useDraft } from '../../src/state/onboarding';
import { Card, Segmented } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { shortDate } from '../../src/ui/labels';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { PhaseTimeline } from '../../src/ui/PhaseTimeline';
import { SignInButtons } from '../../src/ui/SignInButtons';
import { T } from '../../src/ui/Text';
import { color, motion, radius, space, themed } from '../../src/ui/theme';
import { WeekView } from '../../src/ui/WeekView';

export default function Review() {
  const { draft, update } = useDraft();
  const { actions } = useApp();
  const auth = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = localToday();
  const result = useMemo(() => draftToResult(draft, today), [draft, today]);
  const start = result.profile.planStartDate;
  const weekStart = startOfWeek(start);
  const input = { profile: result.profile, sportSessions: result.sport, ...(result.camp ? { camp: result.camp } : {}), logs: [], weekStart };
  const sessions = useMemo(() => generateWeek({ ...input, planStartDate: start }), [result, weekStart, start]); // eslint-disable-line react-hooks/exhaustive-deps
  const fullWeek = useMemo(() => generateWeek({ ...input, planStartDate: weekStart }), [result, weekStart]); // eslint-disable-line react-hooks/exhaustive-deps
  const demo = useMemo(() => conflictDemo(result.sport, fullWeek, HARD_WORD[result.profile.sport]), [result, fullWeek]);
  const arc = useMemo(() => (result.camp ? { segments: phaseTimeline(result.camp, {}, today), markers: campWeekMarkers(result.camp, today) } : null), [result, today]);

  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    track('first_plan_viewed', { sport: result.profile.sport, sessions: sessions.length, camp: !!result.camp });
  }, [result, sessions.length]);

  const begin = async () => {
    setSaving(true);
    setError(null);
    try {
      const gym = await gymRef();
      track('onboarding_completed', { sport: result.profile.sport, days: result.profile.liftingDaysPerWeek, goal: result.profile.goal ?? 'all_round', split: result.profile.split ?? 'recommended', camp: !!result.camp, gym });
      if (result.camp) track('camp_created', { weeksOut: Math.ceil(daysBetween(today, result.camp.eventDate) / 7) });
      await actions.completeOnboarding(result);
    } catch (e) {
      setSaving(false);
      setError(e instanceof Error ? e.message : 'Something went wrong saving your plan.');
    }
  };

  const n = result.sport.length;
  return (
    <OnboardingFrame
      step="review"
      title="Review your schedule"
      subtitle={`${result.profile.liftingDaysPerWeek} lifting sessions a week, ${result.profile.sessionMinutes} min each, organized around ${n > 0 ? `your ${n} sport session${n === 1 ? '' : 's'}` : 'your sport training'}.`}
      cta="Start training"
      ctaLoading={saving}
      onNext={begin}
      below={error ? <T variant="footnote" color={color.danger} center>{error}</T> : undefined}
    >
      <Animated.View entering={FadeIn.duration(240).easing(motion.easeOut)} style={{ gap: space.lg }}>
        {demo ? <Demo demo={demo} /> : (
          <Card style={{ gap: space.xs }}>
            <T variant="headline">How Camp organizes your week</T>
            <T variant="callout" color={color.textMuted}>Your sport sessions come first. Camp places lifting on the days around them, and the daily check-in adjusts when a session turns out harder than planned.</T>
          </Card>
        )}
        <StartChoice today={today} value={start} onChange={(s) => update({ startDate: s === today ? null : s })} />
        {arc ? (
          <View style={{ gap: space.sm }}>
            <T variant="headline">Building toward {shortDate(result.camp!.eventDate)}</T>
            <PhaseTimeline segments={arc.segments} today={today} markers={arc.markers} />
          </View>
        ) : null}
        <WeekView weekStart={weekStart} sessions={sessions} sport={result.sport} profile={result.profile} today={today} />
        {auth.ready && auth.available && !auth.userId ? (
          <Card style={{ gap: space.md }}>
            <View style={{ gap: 2 }}>
              <T variant="headline">Back up your plan (optional)</T>
              <T variant="footnote" color={color.textMuted}>Keeps your logs safe and follows you to a new phone. You can do this later in Settings.</T>
            </View>
            <SignInButtons verb="continue" />
          </Card>
        ) : null}
      </Animated.View>
    </OnboardingFrame>
  );
}

function Demo({ demo }: { demo: ConflictDemo }) {
  return (
    <Card style={{ gap: space.md }}>
      <T variant="eyebrow" color={color.textMuted}>How Camp plans around your sport</T>
      <View style={styles.cols} accessible accessibilityLabel={`Your current schedule: ${demo.current}, before hard training on ${demo.hardDay}. Camp's proposed schedule: ${demo.camp}.`}>
        <View style={[styles.col, { borderColor: color.danger }]}>
          <T variant="caption" color={color.textMuted}>Your current schedule</T>
          <T variant="subhead" style={{ fontWeight: '600' }}>{demo.current}</T>
          <T variant="caption" color={color.danger}>Hard session {demo.hardDay}</T>
        </View>
        <Icon name="arrow.right" size={16} color={color.textMuted} />
        <View style={[styles.col, { borderColor: color.accent }]}>
          <T variant="caption" color={color.textMuted}>Camp’s proposed schedule</T>
          <T variant="subhead" style={{ fontWeight: '600' }}>{demo.camp}</T>
          <T variant="caption" color={color.accent}>{demo.campAction === 'moved' ? 'Rescheduled' : 'Modified'}</T>
        </View>
      </View>
      <T variant="callout">{demo.reason}</T>
    </Card>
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
  return (
    <View style={{ gap: space.sm }}>
      <T variant="headline">When do you want to start?</T>
      <Segmented options={options} value={options.some((o) => o.value === value) ? value : today} onChange={onChange} />
    </View>
  );
}

const styles = themed(() => ({
  cols: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  col: { flex: 1, gap: 4, padding: space.md, borderRadius: radius.md, borderWidth: 1, backgroundColor: color.surface },
}));
