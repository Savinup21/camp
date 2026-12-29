import { router } from 'expo-router';
import { track } from '../../src/analytics/track';
import { safely } from '../../src/ui/safely';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addDays, startOfWeek, type PlannedSession, type Sport } from '../../src/engine';
import { localToday } from '../../src/lib/ids';
import { useApp } from '../../src/state/AppData';
import { flash, useFlash } from '../../src/state/flash';
import { usePro } from '../../src/purchases/ProProvider';
import { isFreeWeek, useWeek } from '../../src/state/plan';
import { weekShadow } from '../../src/state/weekShadow';
import { revealHeadline } from '../../src/state/reveal';
import { say } from '../../src/engine';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { ShadowTimeline, type ShadowSide } from '../../src/ui/ShadowTimeline';
import { BlurLock, ProNudge, ReplanGateSeen } from '../../src/ui/Locked';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { shortDate } from '../../src/ui/labels';
import { Pressy } from '../../src/ui/Pressy';
import { Screen } from '../../src/ui/Screen';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';
import { WeekView } from '../../src/ui/WeekView';

export default function Week() {
  const today = localToday();
  const thisWeek = startOfWeek(today);
  const [weekStart, setWeekStart] = useState(thisWeek);
  const week = useWeek(weekStart);
  const prevWeek = useWeek(addDays(weekStart, -7));
  const reduced = useReducedMotion();
  const { data, actions } = useApp();
  const { pro } = usePro();
  const changed = useFlash(`week:${weekStart}`);
  if (!week || !data.profile) return null;
  // Camp 2.0 §10: free keeps the current week (and the past); weeks ahead — long-term replanning — are Pro.
  const locked = !pro && weekStart > startOfWeek(localToday()) && !isFreeWeek(data.profile, weekStart);

  const offset = Math.round((Date.parse(weekStart) - Date.parse(thisWeek)) / (7 * 86_400_000));
  const label = offset === 0 ? 'This week' : offset === 1 ? 'Next week' : offset === -1 ? 'Last week' : `${shortDate(weekStart)}`;

  return (
    <Screen title="Week" edges={['top']} accessory={(
      <Pressy onPress={() => router.push('/plan-settings')} accessibilityLabel="Your plan" style={styles.navBtn}>
        <Icon name="slider.horizontal.3" size={20} color={color.textMuted} />
      </Pressy>
    )}>
      <View style={styles.nav}>
        <Pressy onPress={() => setWeekStart(addDays(weekStart, -7))} accessibilityLabel="Previous week" style={styles.navBtn}>
          <Icon name="chevron.left" size={18} color={color.textMuted} />
        </Pressy>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T variant="headline">{label}</T>
          <T variant="footnote" color={color.textMuted}>{shortDate(weekStart)} – {shortDate(addDays(weekStart, 6))}</T>
        </View>
        <Pressy onPress={() => setWeekStart(addDays(weekStart, 7))} accessibilityLabel="Next week" style={styles.navBtn}>
          <Icon name="chevron.right" size={18} color={color.textMuted} />
        </Pressy>
      </View>
      {weekStart < startOfWeek(data.profile.planStartDate) ? (
        <Card style={styles.banner}>
          <T variant="footnote" style={{ flex: 1 }}>Your plan starts {shortDate(data.profile.planStartDate)}. Nothing to lift this week.</T>
        </Card>
      ) : week.overridden ? (
        <Card style={styles.banner}>
          <View style={{ flex: 1, gap: 2 }}>
            <Animated.View key={changed ?? 'changed'} entering={FadeIn.delay(reduced ? 0 : 500).duration(260)}>
              <T variant="footnote" style={{ fontWeight: '600' }} accessibilityLiveRegion="polite">{changed ?? 'Training changed for this week only.'}</T>
            </Animated.View>
            <T variant="caption" color={color.textMuted}>This week only — your usual week stays the same.</T>
          </View>
          <Button label="Reset" kind="secondary" size="md" onPress={() => {
            flash.clear();
            void safely('reset this week', async () => { await actions.clearWeekOverride(weekStart); track('week_changed', { type: 'reset' }); return true; });
          }} />
        </Card>
      ) : (
        <T variant="footnote" color={color.textMuted}>Tap a session to change it, or add one — for this week only.</T>
      )}
      {weekStart >= startOfWeek(data.profile.planStartDate) ? (
        // Free tier, always unblurred — even above the lock. It explains the plan; hiding it defeats it (§6).
        <ShadowSection week={week} prevSessions={prevWeek?.sessions ?? []} sport={data.profile.sport} weekStart={weekStart} reduced={reduced} />
      ) : null}
      {locked ? (
        <><ReplanGateSeen where="week" />
        <BlurLock title="Weeks ahead are Pro" body="Pro keeps replanning every week around your changing sport schedule." source="week" illustration="freeWeekDone">
          <WeekView weekStart={weekStart} sessions={week.sessions} sport={week.sport} profile={data.profile} today={today} />
        </BlurLock></>
      ) : (
        <WeekView
          weekStart={weekStart}
          sessions={week.sessions}
          sport={week.sport}
          profile={data.profile}
          today={today}
          status={week.status}
          loggedSport={new Set(data.cardio.filter((c) => c.sportSessionId).map((c) => `${c.date}|${c.sportSessionId}`))}
          onPressSession={(s) => router.push(week.status[s.id] === 'done'
            ? { pathname: '/summary/[id]', params: { id: s.id } }
            : { pathname: '/session/[id]', params: { id: s.id } })}
          skippedSport={data.overrides.filter((o) => o.weekStart === weekStart && o.op === 'drop')
            .flatMap((o) => data.sport.filter((s) => s.id === o.sportSessionId))}
          onPressSport={(s) => {
            const logged = data.cardio.find((c) => c.sportSessionId === s.id && c.date === addDays(weekStart, s.weekday));
            router.push(logged ? { pathname: '/cardio-log', params: { id: logged.id } } : { pathname: '/week-edit', params: { weekStart, sessionId: s.id } });
          }}
          onAddSport={(d) => router.push({ pathname: '/week-edit', params: { weekStart, weekday: String(d) } })}
        />
      )}
      {!pro && isFreeWeek(data.profile, weekStart) && weekStart === startOfWeek(today) ? (
        <ProNudge source="week" title="Next week is already planned"
          body="See it with Pro — every week after this one is built around your training, and re-plans when it changes." />
      ) : null}
      <Pressy onPress={() => router.push('/schedule')} style={styles.link} accessibilityRole="link" accessibilityLabel="Change my usual week">
        <Icon name="calendar" size={16} color={color.accent} />
        <T variant="subhead" color={color.accent}>Change my usual week</T>
      </Pressy>
    </Screen>
  );
}

/** 48h heavy-leg shadow over this week's training, from the live plan. */
function ShadowSection({ week, prevSessions, sport, weekStart, reduced }: {
  week: NonNullable<ReturnType<typeof useWeek>>; prevSessions: PlannedSession[]; sport: Sport; weekStart: string; reduced: boolean;
}) {
  const ws = weekShadow({ sessions: week.sessions, prevSessions, sportSessions: week.sport, sport, weekStart, overridden: week.overridden });
  const a = ws.side.analysis;
  const visible = !(a.hardSessionsTotal === 0 && a.conflicts.length === 0);
  useEffect(() => {
    if (visible) track('week_shadow_viewed', { conflicts: a.conflicts.length, hardShadowed: a.hardSessionsShadowed });
  }, [weekStart, visible]); // eslint-disable-line react-hooks/exhaustive-deps
  // The plan adapting is the core value (design polish Part 1): when this week's plan changes (a one-week change
  // moved training), the heavy blocks slide from where they were to their new days, then the "what changed" line fades in.
  const sig = ws.side.lifts.map((l) => `${l.date}:${l.heavy.join('+')}`).join('|');
  const prev = useRef<{ weekStart: string; sig: string; side: ShadowSide } | null>(null);
  const [slide, setSlide] = useState<{ before: ShadowSide; phase: 'before' | 'after' } | null>(null);
  useEffect(() => {
    const p = prev.current;
    prev.current = { weekStart, sig, side: ws.side };
    if (!p || p.weekStart !== weekStart || p.sig === sig) return;
    setSlide({ before: p.side, phase: 'before' });
    const t = requestAnimationFrame(() => setSlide({ before: p.side, phase: 'after' }));
    return () => cancelAnimationFrame(t);
  }, [weekStart, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!visible) return null;
  return (
    <Card style={{ gap: space.sm, padding: space.md }}>
      <T variant="eyebrow" color={color.textMuted}>Heavy work vs. your training</T>
      <ShadowTimeline weekStart={weekStart} sportSessions={week.sport} sport={sport} before={slide?.before ?? null} after={ws.side}
        phase={slide?.phase ?? 'after'}
        reducedMotion={reduced} summary={`This week. ${revealHeadline(a.hardSessionsShadowed, a.hardSessionsTotal, sport)}`} />
      {ws.line ? <T variant="footnote" color={color.textMuted}>{say(ws.line)}</T> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, alignSelf: 'center' },
});
