import { router } from 'expo-router';
import { track } from '../../src/analytics/track';
import { safely } from '../../src/ui/safely';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addDays, startOfWeek } from '../../src/engine';
import { localToday } from '../../src/lib/ids';
import { useApp } from '../../src/state/AppData';
import { flash, useFlash } from '../../src/state/flash';
import { usePro } from '../../src/purchases/ProProvider';
import { isFreeWeek, useWeek } from '../../src/state/plan';
import { BlurLock } from '../../src/ui/Locked';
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
  const { data, actions } = useApp();
  const { pro } = usePro();
  const changed = useFlash(`week:${weekStart}`);
  if (!week || !data.profile) return null;
  // Free: the plan's first week, and anything before it (there's nothing there anyway).
  const locked = !pro && weekStart > startOfWeek(data.profile.planStartDate) && !isFreeWeek(data.profile, weekStart);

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
            <T variant="footnote" style={{ fontWeight: '600' }} accessibilityLiveRegion="polite">{changed ?? 'Training changed for this week only.'}</T>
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
      {locked ? (
        <BlurLock title="Your plan keeps going" body="Week 1 was free. Pro plans every week after it around your training." source="week">
          <WeekView weekStart={weekStart} sessions={week.sessions} sport={week.sport} profile={data.profile} today={today} />
        </BlurLock>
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
      <Pressy onPress={() => router.push('/schedule')} style={styles.link} accessibilityRole="link" accessibilityLabel="Change my usual week">
        <Icon name="calendar" size={16} color={color.accent} />
        <T variant="subhead" color={color.accent}>Change my usual week</T>
      </Pressy>
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, alignSelf: 'center' },
});
