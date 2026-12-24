// Horizontal phase bar with week markers and a "you are here" marker. Static — no animation (seen every visit).
import { View } from 'react-native';
import { daysBetween, phaseLabel, type PhaseSegment } from '../engine';
import { useSport } from './useSport';
import { T } from './Text';
import { color, phaseColor, radius, space, themed } from './theme';

export function PhaseTimeline({ segments, today, markers = [] }: { segments: PhaseSegment[]; today: string; markers?: { date: string; weeksOut: number }[] }) {
  const { v } = useSport();
  if (segments.length === 0) return null;
  const start = segments[0].start;
  const total = segments.reduce((n, s) => n + s.days, 0);
  const at = Math.min(total, Math.max(0, daysBetween(start, today) + 0.5)) / total;
  const current = segments.find((s) => today >= s.start && today <= s.end);
  return (
    <View style={{ gap: space.sm }} accessible
      accessibilityLabel={`${v.block.charAt(0).toUpperCase() + v.block.slice(1)} timeline: ${segments.map((s) => `${phaseLabel(s.phase, v)} ${s.days} days`).join(', ')}. You are in ${current ? phaseLabel(current.phase, v) : 'the end'}.`}>
      <View style={styles.markerRow}>
        <View style={[styles.marker, { left: `${at * 100}%` }]}>
          <T variant="caption" color={color.text} style={styles.here}>You</T>
          <View style={styles.pin} />
        </View>
      </View>
      <View style={styles.bar}>
        {segments.map((s) => (
          <View key={s.start} style={{ flex: s.days, backgroundColor: phaseColor[s.phase], opacity: current && s !== current ? 0.45 : 1 }} />
        ))}
      </View>
      {markers.length > 0 ? (
        <View style={styles.weekRow} importantForAccessibility="no-hide-descendants">
          {markers.map((m) => {
            const x = daysBetween(start, m.date) / total;
            if (x < 0 || x > 1) return null;
            // Label every week up to 4 out, then every other week, so labels never collide.
            const label = m.weeksOut <= 4 || m.weeksOut % 2 === 0;
            return (
              <View key={m.date} style={[styles.week, { left: `${x * 100}%` }]}>
                <View style={styles.tick} />
                {label ? <T variant="caption" color={color.textFaint} tabular style={styles.weekLabel}>{m.weeksOut}w</T> : null}
              </View>
            );
          })}
        </View>
      ) : null}
      <View style={styles.legend}>
        {segments.filter((s) => s.phase !== 'general').map((s) => (
          <View key={s.start} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: phaseColor[s.phase] }]} />
            <T variant="caption" color={s === current ? color.text : color.textMuted}>{phaseLabel(s.phase, v)}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  markerRow: { height: 26 },
  marker: { position: 'absolute', top: 0, alignItems: 'center', width: 40, marginLeft: -20 },
  here: { fontWeight: '700' },
  pin: { width: 2, height: 8, backgroundColor: color.text, marginTop: 1 },
  bar: { flexDirection: 'row', height: 12, borderRadius: radius.pill, overflow: 'hidden', gap: 2 },
  weekRow: { height: 22, marginTop: -4 },
  week: { position: 'absolute', top: 0, width: 28, marginLeft: -14, alignItems: 'center' },
  tick: { width: 1, height: 5, backgroundColor: color.borderStrong },
  weekLabel: { fontSize: 11 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 8, height: 8, borderRadius: 4 },
}));
