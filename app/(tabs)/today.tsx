import { sportFill } from '../../src/sports/tokens';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useLocalDate } from '../../src/lib/useLocalDate';
import { track } from '../../src/analytics/track';
import { usePro } from '../../src/purchases/ProProvider';
import { getDb } from '../../src/db/client';
import { markOnce, takePaywallHook } from '../../src/db/repos';
import { LockedCard, openPaywall, ProNudge, ReplanGateSeen } from '../../src/ui/Locked';
import { sessionWord } from '../../src/ui/sportCopy';
import { Pressy } from '../../src/ui/Pressy';
import { ActionSheetIOS, View } from 'react-native';
import { startOfWeek, weekdayOf, type PlannedSession } from '../../src/engine';
import { MSG } from '../../src/engine/copy';
import { newId } from '../../src/lib/ids';
import { useApp } from '../../src/state/AppData';
import { isFreeWeek, nextSession, useToday } from '../../src/state/plan';
import { Button } from '../../src/ui/Button';
import { CheckInCard } from '../../src/ui/CheckInCard';
import { WeeklyRecap } from '../../src/ui/WeeklyRecap';
import { MyWorkoutsCard } from '../../src/ui/MyWorkoutsCard';
import { CampCard } from '../../src/ui/CampCard';
import { DayControls, HowCampWorks, PlanRow, TrainingToday } from '../../src/ui/TodayHub';
import { trainingContext } from '../../src/state/hub';
import { Card } from '../../src/ui/controls';
import { safely } from '../../src/ui/safely';
import { Icon } from '../../src/ui/Icon';
import { DAY_SHORT, longDate, sessionTitle } from '../../src/ui/labels';
import { Screen } from '../../src/ui/Screen';
import { SessionCard } from '../../src/ui/SessionCard';
import { EmptyState } from '../../src/ui/EmptyState';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { DURATION, EASE } from '../../src/ui/motion';
import { T } from '../../src/ui/Text';
import { color, space, themed } from '../../src/ui/theme';

export default function Today() {
  // Changes at midnight and on returning to the app → the check-in resets each day.
  const today = useLocalDate();
  const plan = useToday(today);
  const { data, actions } = useApp();
  const { pro } = usePro();
  const reduced = useReducedMotion();
  const cardIn = (reduced ? FadeIn : FadeInDown).duration(DURATION.medium).easing(EASE.out);
  useEffect(() => {
    // First launch after onboarding → show the paywall once (it's dismissible).
    // Persisted hook: survives the app being killed between onboarding and Today; shown once ever.
    void getDb().then(takePaywallHook).then((show) => { if (show && !pro) requestAnimationFrame(() => openPaywall('onboarding')); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const freeWeekOver = !!data.profile && !pro && !isFreeWeek(data.profile, startOfWeek(today));
  useEffect(() => {
    // Launch metric: the first time Today shows the lock after week 1 (once per install).
    if (freeWeekOver) void getDb().then((db) => markOnce(db, 'free_week_ended')).then((first) => { if (first) track('free_week_ended', {}); });
  }, [freeWeekOver]);
  if (!plan || !data.profile) return null;
  const locked = freeWeekOver;

  const { session, original, checkIn } = plan;
  const workout = session ? data.workouts.find((w) => w.id === session.id) : undefined;
  const started = today >= data.profile.planStartDate;
  const forced = data.forceOriginal.includes(today);

  // Check-in prefills (D2/D17): schedule + what was actually logged, each with the reason shown.
  const ctx = trainingContext(data, today);

  return (
    <Screen title="Today" subtitle={longDate(today, weekdayOf(today))} edges={['top']} pinned={<PlanRow />}
      accessory={(
        <Pressy onPress={() => router.push('/settings')} accessibilityLabel="Settings" style={styles.gear}>
          <Icon name="gearshape" size={20} color={color.textMuted} />
        </Pressy>
      )}>
      <WeeklyRecap today={today} />
      <CampCard />
      {started && !checkIn ? (
        <StartCheckIn onStart={() => router.push('/check-in')} />
      ) : started && checkIn ? (
        <CheckInCard
          key={`checkin-${today}`}
          date={today}
          checkIn={checkIn}
          sport={data.profile.sport}
          hardRecent={ctx.recent.value}
          hardSoon={ctx.soon.value}
          locked={!!workout}
          newId={newId}
          onEdit={() => router.push('/check-in')}
          onSave={() => undefined}
        />
      ) : null}

      {started ? <TrainingToday date={today} /> : null}

      {session ? (
        <>
          {session.adjustedBy?.includes('sharp_pain') ? <SharpPain /> : null}
          {locked ? (
            <><ReplanGateSeen where="today" /><LockedCard title="Today’s session is ready" source="today"
              body={`Week 1 was free. Pro keeps building your plan around your training — today is ${sessionTitle({ kind: session.kind, variant: session.variant }).toLowerCase()}.`} /></>
          ) : (
          // Re-keyed by the check-in result: submitting a check-in slides the (possibly changed) session up into place.
          <Animated.View key={`${session.id}|${checkIn?.id ?? 'none'}|${(session.adjustedBy ?? []).join(',')}`} entering={cardIn}>
          <SessionCard session={workout?.plan ?? session}>
            <SessionActions session={session} workoutId={workout?.id} completed={!!workout?.completedAt}
              setsLogged={workout?.setsLogged ?? 0} duration={workout?.durationMin} />
            {!workout && original && session.adjustedBy?.includes('very_low_readiness') && !forced ? (
              <Button label="Do the original anyway" kind="ghost" size="md" onPress={() => confirmOriginal(original, () => safely('switch sessions', () => actions.setForceOriginal(today, true)))} />
            ) : null}
            {!workout && forced && checkIn ? (
              <Button label="Switch back to recovery" kind="ghost" size="md" onPress={() => safely('switch sessions', () => actions.setForceOriginal(today, false))} />
            ) : null}
            {!workout && started ? <DayControls session={session} date={today} /> : null}
            {workout && !workout.completedAt && checkIn && original ? (
              <T variant="footnote" color={color.textMuted}>You started before checking in, so this session stays as it was.</T>
            ) : null}
          </SessionCard>
          </Animated.View>
          )}
        </>
      ) : (
        <RestDay reason={plan.restReason} beforeStart={!started} />
      )}
      <MyWorkoutsCard />
      {/* Free week, from Thursday: next week is where Pro starts. A plain fact, no countdown (spec §4). */}
      {!pro && !freeWeekOver && weekdayOf(today) >= 3 ? (
        <ProNudge source="today" title="Next week, planned around your training"
          body={sportFill(`Week 1 is free. Pro builds every week after it around your ${sessionWord(data.profile.sport)}, your check-ins and your {event}.`, data.profile.sport)} />
      ) : null}
      <HowCampWorks />
    </Screen>
  );
}

/** §3.2: confirmation sheet before overriding a red day. Logged as session_override_red. */
function confirmOriginal(original: PlannedSession, onYes: () => void) {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: 'Do the original session?',
      message: 'You checked in very low today. The original session is harder than your body may want. Do it anyway?',
      options: ['Keep recovery', `Do the ${sessionTitle({ kind: original.kind, variant: original.variant }).toLowerCase()} session`],
      cancelButtonIndex: 0,
      destructiveButtonIndex: 1,
    },
    (i) => {
      if (i !== 1) return;
      track('session_override_red', { kind: original.kind });
      onYes();
    },
  );
}

function SessionActions({ session, workoutId, completed, setsLogged, duration }: {
  session: PlannedSession; workoutId?: string; completed: boolean; setsLogged: number; duration?: number;
}) {
  if (completed && workoutId) {
    return (
      <View style={styles.done}>
        <Icon name="checkmark.circle.fill" size={20} color={color.success} />
        <T variant="headline" style={{ flex: 1 }}>Done — {setsLogged} sets in {duration} min</T>
        <Button label="Summary" kind="secondary" size="md" onPress={() => router.push({ pathname: '/summary/[id]', params: { id: workoutId } })} />
      </View>
    );
  }
  return (
    <Button label={workoutId ? 'Resume session' : 'Start session'} icon={workoutId ? 'play.fill' : undefined}
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: session.id } })} />
  );
}

function SharpPain() {
  return (
    <Card style={[styles.alert, { borderColor: color.danger }]}>
      <Icon name="exclamationmark.triangle.fill" size={20} color={color.danger} />
      <T variant="callout" style={{ flex: 1 }}>{MSG.sharpPain}</T>
    </Card>
  );
}

/** Today's check-in not done yet: one clear button instead of the questions sitting open. */
function StartCheckIn({ onStart }: { onStart: () => void }) {
  return (
    <Card style={styles.start}>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="headline">Daily check-in</T>
        <T variant="footnote" color={color.textMuted}>10 seconds. Tells the plan how you’re feeling today.</T>
      </View>
      <Button label="Start check-in" size="md" icon="checklist" onPress={onStart} />
    </Card>
  );
}

function RestDay({ reason, beforeStart }: { reason: string; beforeStart: boolean }) {
  const { data } = useApp();
  const today = useLocalDate();
  const upcoming = nextSession(data, today, today);
  return (
    <Card style={{ gap: space.md }}>
      {beforeStart ? (
        <>
          <View style={styles.restHead}>
            <Icon name="calendar" size={22} color={color.textMuted} />
            <T variant="title2">Almost time</T>
          </View>
          <T variant="callout">{reason}</T>
        </>
      ) : (
        // The line is the real rest-day reason from the engine (sport word included).
        <EmptyState illustration="restDay" title="Rest day" line={reason} />
      )}
      {upcoming ? (
        <T variant="footnote" color={color.textMuted}>Next lift: {sessionTitle(upcoming)} on {DAY_SHORT[weekdayOf(upcoming.date)]}.</T>
      ) : null}
    </Card>
  );
}

const styles = themed(() => ({
  start: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderColor: color.accent },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  restHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  alert: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  gear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
