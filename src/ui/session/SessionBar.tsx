// Live session header (FormX's SessionBar): title + Finish, then TIME · VOLUME · SETS. No XP (Camp has none).
// The clock is computed from the stored start, so it's right after backgrounding or a relaunch.
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import type { LoggedSet, Units } from '../../engine';
import { fmtElapsed, sessionVolume } from '../../state/sessionView';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Pressy } from '../Pressy';
import { T } from '../Text';
import { color, space, themed } from '../theme';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

export function SessionBar({ title, startedAt, sets, units, planned, onClose, onFinish, busy }: {
  title: string; startedAt: string; sets: readonly LoggedSet[]; units: Units; planned: number;
  onClose: () => void; onFinish: () => void; busy: boolean;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const volume = sessionVolume(sets, units);
  const working = sets.filter((s) => s.kind !== 'warmup').length;
  return (
    <View style={styles.wrap}>
      <View style={styles.titleRow}>
        <Pressy onPress={onClose} accessibilityLabel="Minimise. The session keeps running" style={styles.iconBtn}>
          <Icon name="chevron.down" size={18} color={color.textMuted} />
        </Pressy>
        <T variant="headline" numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">{title}</T>
        <Button label="Finish" size="md" onPress={onFinish} loading={busy} />
      </View>
      <View style={styles.stats} accessible accessibilityLabel={`Time ${fmtElapsed(now - Date.parse(startedAt))}. Volume ${volume} ${units}. ${working} of ${planned} sets.`}>
        <Stat label="TIME" value={fmtElapsed(now - Date.parse(startedAt))} accent />
        <View style={styles.divider} />
        <Stat label="VOLUME" value={`${volume.toLocaleString()} ${units}`} />
        <View style={styles.divider} />
        <Stat label="SETS" value={`${working}/${planned}`} />
      </View>
    </View>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.stat}>
      <T style={[styles.val, accent ? { color: color.accent } : null]} numberOfLines={1}>{value}</T>
      <T style={styles.label}>{label}</T>
    </View>
  );
}

const styles = themed(() => ({
  wrap: { backgroundColor: color.surface, borderBottomWidth: 1, borderBottomColor: color.border },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.xs, paddingRight: space.md, paddingTop: space.xs, paddingBottom: space.xs },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, paddingBottom: space.sm },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  divider: { width: 1, height: 24, backgroundColor: color.border },
  val: { fontFamily: MONO, fontSize: 15, fontWeight: '800', color: color.text },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: color.textFaint },
}));
