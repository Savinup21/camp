// Per-lift trend (§3.6): top-set load over time, one line, x = date. Estimated 1RM (Epley) as a second,
// dashed line — 18+ only. Fewer than 2 points → empty state.
// Dataviz: 2px lines, 8px markers with a 2px surface ring, recessive grid, a legend whenever there are
// 2 series (identity never by color alone: the e1RM line is also dashed). Palette validated on the dark
// surface (orange #F5512C / blue #3F8EE6: lightness band, CVD ΔE 26, contrast ≥ 3:1).
// Tap a point = the mobile hover: the readout shows its values. The session list below is the table view.
import { EmptyState } from './EmptyState';
import { EMPTY } from './emptyCopy';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { shortDate } from './labels';
import { T } from './Text';
import { color, space } from './theme';

export interface LiftPoint { date: string; load: number; e1rm?: number }

const H = 160;
const PAD = { top: 10, bottom: 10, left: 0, right: 12 };

/** Round the y-range out to "nice" steps so gridlines land on readable numbers. */
function yScale(values: number[]): { lo: number; hi: number; ticks: number[] } {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const step = [1, 2.5, 5, 10, 20, 25, 50, 100].find((s) => span / s <= 4) ?? 100;
  const lo = Math.max(0, Math.floor((min - span * 0.1) / step) * step);
  const hi = Math.ceil((max + span * 0.1) / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 10) / 10);
  return { lo, hi: hi === lo ? lo + step : hi, ticks };
}

export function LiftChart({ points, units, showE1rm }: { points: LiftPoint[]; units: string; showE1rm: boolean }) {
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  if (points.length < 2) {
    return <EmptyState illustration="chart" line={EMPTY.chart.line} compact />;
  }
  const e1 = showE1rm && points.every((p) => p.e1rm !== undefined);
  const { lo, hi, ticks } = yScale(points.flatMap((p) => (e1 ? [p.load, p.e1rm!] : [p.load])));
  const t0 = Date.parse(points[0].date);
  const t1 = Date.parse(points[points.length - 1].date);
  const plotW = Math.max(1, w - 40 - PAD.right);
  const x = (d: string) => 40 + (t1 === t0 ? plotW / 2 : ((Date.parse(d) - t0) / (t1 - t0)) * plotW);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  const shown = sel ?? points.length - 1;
  const p = points[shown];
  const best = Math.max(...points.map((q) => q.load));

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.readout} accessibilityLiveRegion="polite">
        <T variant="title2" tabular>{p.load} {units}</T>
        <T variant="footnote" color={color.textMuted} tabular>
          {shortDate(p.date)}{p.load === best ? ' · best' : ''}{sel === null ? ' · latest' : ''}{e1 ? ` · est. max ${p.e1rm} ${units}` : ''}
        </T>
      </View>
      {e1 ? (
        <View style={styles.legend} accessibilityElementsHidden>
          <View style={styles.key}><View style={[styles.swatch, { backgroundColor: color.chartBar }]} /><T variant="caption" color={color.textMuted}>Top set</T></View>
          <View style={styles.key}><View style={[styles.swatch, styles.dashed, { borderColor: color.chartLine2 }]} /><T variant="caption" color={color.textMuted}>Estimated max</T></View>
        </View>
      ) : null}
      <View style={{ height: H }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
        accessible accessibilityLabel={`Top set from ${points[0].load} to ${points[points.length - 1].load} ${units} over ${points.length} sessions. Best ${best} ${units}.`}>
        {w > 0 ? (
          <>
            <Svg width={w} height={H}>
              {ticks.map((t) => <Line key={t} x1={40} x2={w - PAD.right} y1={y(t)} y2={y(t)} stroke={color.chartGrid} strokeWidth={1} />)}
              {e1 ? (
                <Polyline points={points.map((q) => `${x(q.date)},${y(q.e1rm!)}`).join(' ')} fill="none" stroke={color.chartLine2} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" strokeLinecap="round" />
              ) : null}
              <Polyline points={points.map((q) => `${x(q.date)},${y(q.load)}`).join(' ')} fill="none" stroke={color.chartBar} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {points.map((q, i) => (
                <Circle key={`${q.date}-${i}`} cx={x(q.date)} cy={y(q.load)} r={i === shown ? 5 : 4} fill={color.chartBar} stroke={color.surface} strokeWidth={2} />
              ))}
            </Svg>
            {ticks.map((t) => (
              <T key={t} variant="caption" color={color.textFaint} tabular style={[styles.tick, { top: y(t) - 8 }]}>{t}</T>
            ))}
            {points.map((q, i) => {
              const cx = x(q.date);
              const prev = i > 0 ? x(points[i - 1].date) : 40;
              const next = i < points.length - 1 ? x(points[i + 1].date) : w;
              const left = i === 0 ? 40 : (prev + cx) / 2;
              const right = i === points.length - 1 ? w : (cx + next) / 2;
              return (
                <Pressable key={`hit-${i}`} onPress={() => setSel(i === sel ? null : i)} style={[styles.hit, { left, width: Math.max(8, right - left) }]}
                  accessibilityRole="button" accessibilityLabel={`${shortDate(q.date)}: ${q.load} ${units}`} />
              );
            })}
          </>
        ) : null}
      </View>
      <View style={styles.axis}>
        <T variant="caption" color={color.textFaint}>{shortDate(points[0].date)}</T>
        <T variant="caption" color={color.textFaint}>{shortDate(points[points.length - 1].date)}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { gap: 2 },
  legend: { flexDirection: 'row', gap: space.lg },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 2, borderRadius: 1 },
  dashed: { height: 0, borderTopWidth: 2, borderStyle: 'dashed', backgroundColor: 'transparent' },
  tick: { position: 'absolute', left: 0, width: 34, fontSize: 11 },
  hit: { position: 'absolute', top: 0, bottom: 0 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 40 },
});
