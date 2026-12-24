// 7-day view: sport sessions and lifting sessions together, each lifting day with its one-line reason.
import { useSport } from './useSport';
import { View } from 'react-native';
import { addDays, phaseLabel, type PlannedSession, type Profile, type SportSession } from '../engine';
import type { DayStatus } from '../state/planCore';
import { Pill } from './controls';
import { Icon } from './Icon';
import { DAY_SHORT, sessionTitle, sportLabel } from './labels';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, intensityColor, intensityLabel, kindColor, radius, space, themed } from './theme';

interface Props {
  weekStart: string;
  sessions: PlannedSession[];
  sport: SportSession[];
  profile: Profile;
  today: string;
  /** Per session: planned / started / done / missed (past days show what actually happened). */
  status?: Readonly<Record<string, DayStatus>>;
  onPressSession?: (s: PlannedSession) => void;
  onPressSport?: (s: SportSession) => void;
  /** Add an extra sport session on a weekday (this week only). */
  onAddSport?: (weekday: number) => void;
  /** `${date}|${sportSessionId}` of scheduled sessions the athlete has logged (✓). */
  loggedSport?: ReadonlySet<string>;
  /** Sessions marked skipped this week (shown struck through). */
  skippedSport?: readonly SportSession[];
}

export function WeekView({ weekStart, sessions, sport, today, status, onPressSession, onPressSport, onAddSport, loggedSport, skippedSport = [] }: Props) {
  const { v } = useSport();
  return (
    <View style={{ gap: space.sm }}>
      {DAY_SHORT.map((label, d) => {
        const date = addDays(weekStart, d);
        const lift = sessions.find((s) => s.date === date);
        const daySport = sport.filter((s) => s.weekday === d);
        const isToday = date === today;
        const past = date < today;
        const st = lift ? status?.[lift.id] : undefined;
        return (
          <View key={date} style={[styles.day, isToday ? styles.today : null, past && !isToday ? { opacity: 0.55 } : null]}>
            <View style={styles.dateCol}>
              <T variant="caption" color={isToday ? color.accent : color.textMuted} style={{ fontWeight: '700' }}>{label.toUpperCase()}</T>
              <T variant="title3" tabular color={isToday ? color.accent : color.text}>{Number(date.slice(8))}</T>
            </View>
            <View style={styles.body}>
              {daySport.length > 0 || onAddSport || skippedSport.some((s) => s.weekday === d) ? (
                <View style={styles.sportRow}>
                  {daySport.map((s) => (
                    <Pressy key={s.id} onPress={onPressSport ? () => onPressSport(s) : undefined} disabled={!onPressSport}
                      accessibilityLabel={`${intensityLabel[s.intensity]} sport session, ${s.timeOfDay.toUpperCase()}${onPressSport ? '. Tap to change for this week' : ''}`}
                      style={[styles.sport, { borderColor: intensityColor[s.intensity] }]} hitSlop={8}>
                      <View style={[styles.dot, { backgroundColor: intensityColor[s.intensity] }]} />
                      <T variant="caption" style={{ fontWeight: '600' }}>{sportLabel(s)}</T>
                      {loggedSport?.has(`${date}|${s.id}`) ? <Icon name="checkmark" size={11} color={color.success} /> : null}
                    </Pressy>
                  ))}
                  {skippedSport.filter((s) => s.weekday === d).map((s) => (
                    <View key={`skip-${s.id}`} style={[styles.sport, { borderColor: color.border, opacity: 0.6 }]} accessibilityLabel={`${sportLabel(s)}, skipped`}>
                      <T variant="caption" color={color.textMuted} style={{ textDecorationLine: 'line-through' }}>{sportLabel(s)}</T>
                    </View>
                  ))}
                  {onAddSport && !past ? (
                    <Pressy onPress={() => onAddSport(d)} accessibilityLabel={`Add a training session on ${label} this week`}
                      style={[styles.sport, styles.addSport]} hitSlop={8}>
                      <Icon name="plus" size={11} color={color.textMuted} />
                      <T variant="caption" color={color.textMuted} style={{ fontWeight: '600' }}>{daySport.length ? 'Add' : 'Add training'}</T>
                    </Pressy>
                  ) : null}
                </View>
              ) : null}
              {lift ? (
                <Pressy onPress={onPressSession && st !== 'missed' ? () => onPressSession(lift) : undefined} disabled={!onPressSession || st === 'missed'}
                  accessibilityLabel={`${sessionTitle(lift)} session${st === 'done' ? ', done' : st === 'started' ? ', in progress' : st === 'missed' ? ', not logged' : ''}. ${lift.why}`}
                  style={styles.lift} pressedStyle={{ backgroundColor: color.surfacePressed }}>
                  <View style={[styles.kindBar, { backgroundColor: kindColor[lift.kind] }]} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.liftHead}>
                      <T variant="headline">{sessionTitle(lift)}</T>
                      <T variant="footnote" color={color.textMuted} tabular>{lift.minutes} min</T>
                      {lift.phase !== 'general' ? <Pill label={phaseLabel(lift.phase, v)} tint={kindColor[lift.kind]} /> : null}
                      {st === 'done' ? <Icon name="checkmark.circle.fill" size={16} color={color.success} /> : null}
                      {st === 'started' ? <Pill label="In progress" tint={color.accent} /> : null}
                      {st === 'missed' ? <T variant="caption" color={color.textFaint}>Not logged</T> : null}
                    </View>
                    <T variant="footnote" color={color.textMuted}>{lift.why}</T>
                  </View>
                  {onPressSession && st !== 'missed' ? <Icon name="chevron.right" size={14} color={color.textFaint} /> : null}
                </Pressy>
              ) : daySport.length === 0 ? (
                <T variant="subhead" color={color.textFaint} style={{ paddingVertical: space.xs }}>Rest</T>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = themed(() => ({
  day: { flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border },
  today: { borderColor: color.accent },
  dateCol: { width: 36, alignItems: 'center', paddingTop: 2 },
  body: { flex: 1, gap: space.sm, justifyContent: 'center' },
  sportRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  sport: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32, paddingHorizontal: space.sm, borderRadius: radius.pill, borderWidth: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  addSport: { borderColor: color.borderStrong, borderStyle: 'dashed' },
  lift: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.sm, backgroundColor: color.surfaceRaised },
  kindBar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  liftHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
}));
