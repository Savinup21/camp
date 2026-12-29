import { router } from 'expo-router';
import { milestonesDue } from '../../src/analytics/milestones';
import { useEffect } from 'react';
import { useLocalDate } from '../../src/lib/useLocalDate';
import { track, trackOnce } from '../../src/analytics/track';
import { usePro } from '../../src/purchases/ProProvider';
import { getDb } from '../../src/db/client';
import { markOnce, takePaywallHook } from '../../src/db/repos';
import { openPaywall } from '../../src/ui/Locked';
import { Pressy } from '../../src/ui/Pressy';
import { ActionSheetIOS, View } from 'react-native';
import { startOfWeek, weekdayOf, type PlannedSession } from '../../src/engine';
import { getSport } from '../../src/sports';
import { nextSportSession, STATUS_LABEL, todayStatus, weekProgress, weekStrip, type NextSport, type StripDay, type TodayStatus } from '../../src/state/todayOverview';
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
import { color, intensityColor, kindColor, LINE, onTint, radius, space, themed } from '../../src/ui/theme';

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

  const { session, original, checkIn } = plan;
  const workout = session ? data.workouts.find((w) => w.id === session.id) : undefined;
  const started = today >= data.profile.planStartDate;
  const forced = data.forceOriginal.includes(today);

  // Check-in prefills (D2/D17): schedule + what was actually logged, each with the reason shown.
  const ctx = trainingContext(data, today);
  // §11 lifecycle milestones (measure only; once per install).
  for (const m of milestonesDue(data.profile.planStartDate, today, data.workouts.filter((w) => !!w.completedAt).map((w) => w.date))) trackOnce(m);
  const status = todayStatus({ started, session, completed: !!workout?.completedAt });
  const loggedToday = data.cardio.some((c) => c.date === today && !!c.sportSessionId);
  const upNext = nextSportSession(data.sport, data.overrides, today, loggedToday);
  const finished = data.workouts.filter((w) => !!w.completedAt);
  const progress = weekProgress(plan.week.sessions, finished);
  const strip = weekStrip({ weekStart: startOfWeek(today), today, sessions: plan.week.sessions, sport: plan.week.sport, doneDates: finished.map((w) => w.date) });

  return (
    <Screen title="Today" edges={['top']} pinned={<PlanRow />}
      accessory={(
        <Pressy onPress={() => router.push('/settings')} accessibilityLabel="Settings" style={styles.gear}>
          <Icon name="gearshape" size={20} color={color.textMuted} />
        </Pressy>
      )}>
      <Overview date={today} status={status} upNext={upNext} sportName={getSport(data.profile.sport).displayName} />

      {session && session.adjustedBy?.includes('sharp_pain') && !workout ? (
        // §6: sharp pain → rest and a qualified assessment. Nothing to start; the check-in can be redone.
        <SharpPain />
      ) : session ? (
        <>
          {/* Re-keyed by the check-in result: submitting a check-in slides the (possibly changed) session up into place. */}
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
        </>
      ) : (
        <RestDay reason={plan.restReason} beforeStart={!started} />
      )}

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

      <ThisWeek days={strip} progress={progress} />
      <CampCard />
      <MyWorkoutsCard />
      <WeeklyRecap today={today} />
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
        // §4: no lifting planned → say so plainly. The line is the real rest-day reason from the engine.
        <EmptyState illustration="restDay" title="No strength session scheduled today" line={reason} />
      )}
      {upcoming ? (
        <T variant="footnote" color={color.textMuted}>Next lift: {sessionTitle(upcoming)} on {DAY_SHORT[weekdayOf(upcoming.date)]}.</T>
      ) : null}
    </Card>
  );
}

const SPORT_INTENSITY: Record<string, string> = { technical: 'Light technical', moderate: 'Moderate', hard: 'Hard session', varies: 'Varies' };

/** §4 hierarchy, top: today's training status and the next sport session. */
function Overview({ date, status, upNext, sportName }: { date: string; status: TodayStatus; upNext: NextSport | null; sportName: string }) {
  const tone = status === 'pain' ? color.danger : status === 'recovery' || status === 'adjusted' ? color.warning : status === 'done' ? color.success : color.accent;
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.overHead}>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="eyebrow" color={color.textMuted}>{longDate(date, weekdayOf(date)).split(',')[0]} · Today</T>
          <T variant="title3">Training overview</T>
        </View>
        <View style={[styles.pill, { borderColor: tone }]} accessible accessibilityLabel={`Status: ${STATUS_LABEL[status]}`}>
          <T variant="caption" color={tone} style={styles.pillText}>{STATUS_LABEL[status]}</T>
        </View>
      </View>
      <View style={[styles.upNext]}>
        <T variant="eyebrow" color={color.textMuted}>Up next</T>
        {upNext ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <View style={[styles.dot, { backgroundColor: intensityColor[upNext.intensity] }]} />
            <T variant="headline" style={{ flex: 1 }}>{sportName} training</T>
            <T variant="footnote" color={color.textMuted}>{upNext.when} · {SPORT_INTENSITY[upNext.intensity]}</T>
          </View>
        ) : (
          <T variant="footnote" color={color.textMuted}>No sport sessions in your schedule. Add them in Settings › Usual training week.</T>
        )}
      </View>
    </Card>
  );
}

/** §4: weekly schedule preview + progress snapshot. Tap → Week tab. */
function ThisWeek({ days, progress }: { days: StripDay[]; progress: { done: number; planned: number } }) {
  return (
    <Pressy onPress={() => router.navigate('/week')} accessibilityRole="button" accessibilityLabel={`This week: ${progress.done} of ${progress.planned} strength sessions completed. Opens Week.`}>
      <Card style={{ gap: space.md }}>
        <View style={styles.overHead}>
          <T variant="eyebrow" color={color.textMuted} style={{ flex: 1 }}>This week</T>
          <Icon name="chevron.right" size={14} color={color.textFaint} />
        </View>
        <View style={styles.strip}>
          {days.map((d) => (
            <View key={d.date} style={styles.stripDay}>
              <T variant="caption" color={d.today ? color.text : color.textMuted} style={d.today ? { fontWeight: '800' } : undefined}>{d.letter}</T>
              <View style={[styles.block, d.lift ? { backgroundColor: d.done ? kindColor[d.lift] : 'transparent', borderColor: kindColor[d.lift] } : null, d.today ? styles.blockToday : null]}>
                {d.lift ? (
                  d.done ? <Icon name="checkmark" size={12} color={onTint(kindColor[d.lift])} weight="bold" />
                    : <T variant="caption" color={kindColor[d.lift]} style={styles.blockText} numberOfLines={1}>{sessionTitle({ kind: d.lift }).slice(0, 3)}</T>
                ) : null}
              </View>
              <View style={[styles.dot, { backgroundColor: d.sport ? intensityColor[d.sport] : 'transparent' }]} />
            </View>
          ))}
        </View>
        <View style={{ gap: 2 }}>
          <T variant="title2" tabular>{progress.done} / {progress.planned}</T>
          <T variant="footnote" color={color.textMuted}>Completed strength sessions</T>
        </View>
      </Card>
    </Pressy>
  );
}

const styles = themed(() => ({
  overHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pill: { borderWidth: LINE, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 4 },
  pillText: { fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  upNext: { gap: space.xs, borderTopWidth: 1, borderTopColor: color.border, paddingTop: space.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
  strip: { flexDirection: 'row', gap: 6 },
  stripDay: { flex: 1, alignItems: 'center', gap: 6 },
  block: { alignSelf: 'stretch', height: 30, borderRadius: radius.sm, borderWidth: LINE, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  blockToday: { borderWidth: 2 },
  blockText: { fontWeight: '800', fontSize: 10, letterSpacing: 0.3, textTransform: 'uppercase' },
  start: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderColor: color.accent },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  restHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  alert: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  gear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
