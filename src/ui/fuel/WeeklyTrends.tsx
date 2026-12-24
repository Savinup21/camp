// Weekly calories (FormX's WeeklyTrendsPanel): Monday–Sunday bars, today highlighted, the day's budget as a tick
// when there is one (Pro). Neutral colours both ways: no red for "over" (D10: no shaming).
import { View } from 'react-native';
import { weekAverage, type WeekBar } from '../../nutrition/plate';
import { T } from '../Text';
import { color, radius, space, themed } from '../theme';

const H = 80;
const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function WeeklyTrends({ bars, today }: { bars: WeekBar[]; today: string }) {
  if (!bars.some((b) => b.consumed > 0)) return null;
  const top = Math.max(1, ...bars.map((b) => Math.max(b.consumed, b.target ?? 0)));
  const avg = weekAverage(bars, today);
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <T variant="eyebrow" color={color.textMuted}>Weekly calories</T>
        {avg !== null ? <T variant="caption" color={color.textMuted} tabular>avg {avg.toLocaleString()} kcal</T> : null}
      </View>
      <View style={styles.chart}>
        {bars.map((b, i) => (
          <View key={b.date} style={styles.col} accessible
            accessibilityLabel={`${DAY_LONG[i]}${b.today ? ', today' : ''}: ${b.consumed.toLocaleString()} calories${b.target ? ` of ${b.target.toLocaleString()}` : ''}`}>
            <View style={styles.barArea}>
              {b.target ? <View style={[styles.target, { bottom: (Math.min(b.target, top) / top) * H }]} /> : null}
              <View style={[styles.bar, { height: Math.max(b.consumed > 0 ? 4 : 0, (b.consumed / top) * H), backgroundColor: b.today ? color.accent : color.textFaint }]} />
            </View>
            <T variant="caption" color={b.today ? color.text : color.textFaint} style={{ fontWeight: b.today ? '700' : '500' }}>{DAY[i]}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  card: { padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  col: { flex: 1, alignItems: 'center', gap: 6 },
  barArea: { height: H, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '70%', maxWidth: 22, borderRadius: 4 },
  target: { position: 'absolute', left: '10%', right: '10%', height: 2, borderRadius: 1, backgroundColor: color.text, opacity: 0.5 },
}));
