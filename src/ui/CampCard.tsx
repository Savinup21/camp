// Camp on Today (2026-12-26): the Camp tab became Workouts, so the event countdown / season phase lives here as one
// compact card that opens the full Camp (or Season) screen. Free builds see it too; the screen shows the Pro card.
import { router } from 'expo-router';
import { View } from 'react-native';
import { campStatus, phaseLabel, seasonPhase } from '../engine';
import { localToday } from '../lib/ids';
import { usePro } from '../purchases/ProProvider';
import { getSport } from '../sports';
import { useApp } from '../state/AppData';
import { countdown, eventTypeLabel } from './campCopy';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, phaseColor, radius, space, themed } from './theme';
import { useSport } from './useSport';

export function CampCard() {
  const { data } = useApp();
  const { pro } = usePro();
  const { v, t } = useSport();
  const profile = data.profile;
  if (!profile) return null;
  const today = localToday();
  const isSeason = getSport(profile.sport).periodization === 'season';

  let title: string;
  let line: string;
  let dot: string | null = null;
  if (isSeason) {
    const phase = data.season ? seasonPhase(profile.sport, data.season, today) : null;
    title = phase && phase !== 'off_season' ? phaseLabel(phase, v) : t('{Block}');
    line = data.season ? (phase === 'off_season' ? 'Off-season — normal training until your dates.' : 'Your plan follows the season.') : t('Add your {block} dates and the plan follows them.');
    if (phase) dot = phaseColor[phase];
  } else if (data.camp && !data.camp.endedAt) {
    const s = campStatus(data.camp, today, { experience: profile.experience, ageBand: profile.ageBand });
    const event = eventTypeLabel(profile.sport, data.camp.eventType);
    if (s.daysOut < 0) { title = t('{Block} done'); line = 'Close it out or start the next one.'; } else {
      title = s.daysOut === 0 ? `${event} day` : `${event} in ${countdown(s).toLowerCase()}`;
      line = s.phase === 'general' ? t('{Block} hasn’t started yet.') : phaseLabel(s.phase, v);
      dot = phaseColor[s.phase];
    }
  } else {
    title = t('{Block}');
    line = t('Got a date coming up? Add it and Camp builds toward it.');
  }

  return (
    <Pressy onPress={() => { haptics.select(); router.push('/camp'); }} style={styles.card} pressedStyle={{ backgroundColor: color.surfacePressed }}
      accessibilityRole="button" accessibilityLabel={`${title}. ${line}${pro ? '' : ' Pro.'} Opens ${v.block}.`}>
      <View style={styles.icon}><Icon name="flag.fill" size={16} color={color.accent} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="headline" numberOfLines={1}>{title}</T>
        <View style={styles.row}>
          {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
          <T variant="footnote" color={color.textMuted} numberOfLines={2} style={{ flex: 1 }}>{line}</T>
        </View>
      </View>
      {!pro ? <View style={styles.pro}><T variant="caption" color={color.accent} style={styles.proText}>PRO</T></View> : null}
      <Icon name="chevron.right" size={14} color={color.textFaint} />
    </Pressy>
  );
}

const styles = themed(() => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface, minHeight: 64 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: `${color.accent}1f` },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pro: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: color.accent },
  proText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
}));
