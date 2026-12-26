// Log (D14): History (month strip + filters, lifting and training together) | Lifts (search → chart) | Bests.
// Log off-plan workouts and training from here. Tabs-level switch doesn't animate (used constantly).
import { router } from 'expo-router';
import { EmptyState } from '../../src/ui/EmptyState';
import { EMPTY } from '../../src/ui/emptyCopy';
import { useMemo, useState } from 'react';
import { ActionSheetIOS, TextInput, View } from 'react-native';
import { addDays, getExercise, phaseLabel, weekdayOf } from '../../src/engine';
import { useSport } from '../../src/ui/useSport';
import { localToday } from '../../src/lib/ids';
import { CARDIO_LABEL } from '../../src/nutrition/goals';
import { useApp } from '../../src/state/AppData';
import { bestsByLift, buildHistory, categoryOf, monthActivity, REP_TARGETS, type Category, type HistoryFilter, type HistoryItem } from '../../src/state/history';
import { Button } from '../../src/ui/Button';
import { Card, Chip, Segmented } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { ADJUST_LABEL, longDate, sessionTitle } from '../../src/ui/labels';
import { Pressy } from '../../src/ui/Pressy';
import { safely } from '../../src/ui/safely';
import { Screen } from '../../src/ui/Screen';
import { T } from '../../src/ui/Text';
import { color, kindColor, radius, space, themed } from '../../src/ui/theme';

type View_ = 'history' | 'lifts' | 'bests';
const DOT = (): Record<Category, string> => ({ lifting: color.accent, sport: color.chartLine2, cardio: color.success });
const FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'lifting', label: 'Lifting' }, { value: 'sport', label: 'Sport training' },
  { value: 'cardio', label: 'Cardio' }, { value: 'offplan', label: 'Off-plan' },
];
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
const shiftMonth = (m: string, n: number) => {
  const d = new Date(`${m}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};

export default function Log() {
  const [view, setView] = useState<View_>('history');
  return (
    <Screen title="Log" edges={['top']}>
      <Segmented options={[{ value: 'history', label: 'History' }, { value: 'lifts', label: 'Lifts' }, { value: 'bests', label: 'Bests' }] as const}
        value={view} onChange={setView} />
      {view === 'history' ? <History /> : view === 'lifts' ? <Lifts /> : <Bests />}
    </Screen>
  );
}

function History() {
  const { data, actions } = useApp();
  const { sport } = useSport();
  const today = localToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [day, setDay] = useState<string | null>(null);
  const groups = useMemo(() => buildHistory(data.workouts, data.cardio, filter, month), [data.workouts, data.cardio, filter, month]);
  const activity = useMemo(() => monthActivity(data.workouts, data.cardio, month), [data.workouts, data.cardio, month]);
  const shown = day ? groups.filter((g) => g.date === day) : groups;

  // Month grid, Monday first.
  const first = `${month}-01`;
  const lead = weekdayOf(first);
  const daysIn = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: daysIn }, (_, i) => addDays(first, i))];
  while (cells.length % 7) cells.push(null);
  // Explicit rows of 7 flex cells. (Percentage widths + wrap broke: Pressy styles its inner view, so the % resolved
  // against an unsized wrapper, and 7 × 14.2857% could round the last cell onto the next line.)
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  const removeTraining = (id: string, name: string) => ActionSheetIOS.showActionSheetWithOptions(
    { title: name, options: ['Cancel', 'Edit', 'Delete'], cancelButtonIndex: 0, destructiveButtonIndex: 2 },
    (i) => {
      if (i === 1) router.push({ pathname: '/cardio-log', params: { id } });
      if (i === 2) void safely('delete that', async () => { await actions.deleteCardio(id); return true; });
    },
  );

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.sm }}>
        <Button label="Add past workout" icon="plus" size="md" onPress={() => router.push({ pathname: '/workout-new', params: { date: day ?? addDays(today, -1) } })} />
        <Button label="Add past training" kind="secondary" icon={sport.icon} size="md" onPress={() => router.push({ pathname: '/cardio-log', params: { date: day ?? addDays(today, -1) } })} />
        <Button label="My workouts" kind="ghost" icon="list.bullet" size="md" onPress={() => router.navigate('/workouts')} />
      </View>

      <Card style={{ gap: space.sm }}>
        <View style={styles.row}>
          <Pressy onPress={() => { setMonth(shiftMonth(month, -1)); setDay(null); }} accessibilityLabel="Previous month" style={styles.navBtn}>
            <Icon name="chevron.left" size={16} color={color.textMuted} />
          </Pressy>
          <T variant="headline" style={{ flex: 1, textAlign: 'center' }}>{monthName(month)}</T>
          <Pressy onPress={() => { setMonth(shiftMonth(month, 1)); setDay(null); }} disabled={month >= today.slice(0, 7)} accessibilityLabel="Next month"
            style={[styles.navBtn, month >= today.slice(0, 7) ? { opacity: 0.3 } : null]}>
            <Icon name="chevron.right" size={16} color={color.textMuted} />
          </Pressy>
        </View>
        <View style={styles.grid}>
          <View style={styles.week}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <T key={`h${i}`} variant="caption" color={color.textFaint} style={styles.cellHead}>{d}</T>)}
          </View>
          {weeks.map((wk, wi) => (
          <View key={`w${wi}`} style={styles.week}>
          {wk.map((date, i) => date === null ? <View key={`e${wi}-${i}`} style={styles.slot} /> : (
            <View key={date} style={styles.slot}>
            <Pressy onPress={() => setDay(day === date ? null : date)} style={[styles.cell, day === date ? styles.cellOn : null]}
              accessibilityLabel={`${longDate(date, weekdayOf(date))}${activity[date] ? `: ${activity[date].join(', ')}` : ', nothing logged'}`}>
              <T variant="footnote" color={date === today ? color.accent : date > today ? color.textFaint : color.text} tabular>{Number(date.slice(8))}</T>
              <View style={styles.dots}>{(activity[date] ?? []).map((c) => <View key={c} style={[styles.dot, { backgroundColor: DOT()[c] }]} />)}</View>
            </Pressy>
            </View>
          ))}
          </View>
          ))}
        </View>
        <View style={styles.legend}>
          {(Object.keys(DOT()) as Category[]).map((c) => (
            <View key={c} style={styles.row}><View style={[styles.dot, { backgroundColor: DOT()[c] }]} /><T variant="caption" color={color.textMuted}>{c === 'sport' ? 'Sport training' : c[0].toUpperCase() + c.slice(1)}</T></View>
          ))}
        </View>
      </Card>

      <View style={styles.chips}>
        {FILTERS.map((f) => <Chip key={f.value} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />)}
      </View>
      {day ? (
        <View style={styles.row}>
          <T variant="footnote" color={color.textMuted} style={{ flex: 1 }}>Showing {longDate(day, weekdayOf(day))}</T>
          <Button label="Whole month" kind="ghost" size="md" onPress={() => setDay(null)} />
        </View>
      ) : null}

      {shown.length === 0 ? (
        <Card>
          {data.workouts.length === 0 && data.cardio.length === 0 ? (
            <EmptyState illustration="noSessions" line={EMPTY.noSessions.line}
              action={{ label: EMPTY.noSessions.action, onPress: () => router.navigate('/today'), kind: 'primary' }} />
          ) : (
            <EmptyState illustration="noSessions" title={`Nothing logged${day ? ' that day' : ' this month'}`}
              line="Finished sessions, your own workouts and training you log show up here." />
          )}
        </Card>
      ) : shown.map((g) => (
        <View key={g.date} style={{ gap: space.sm }}>
          <T variant="eyebrow" color={color.textMuted}>{g.date === today ? 'Today' : longDate(g.date, weekdayOf(g.date))}</T>
          {g.items.map((i) => <HistoryRow key={i.type === 'lift' ? i.w.id : i.c.id} item={i} onLongPressTraining={removeTraining} />)}
        </View>
      ))}
    </View>
  );
}

function HistoryRow({ item, onLongPressTraining }: { item: HistoryItem; onLongPressTraining: (id: string, name: string) => void }) {
  const { v } = useSport();
  if (item.type === 'lift') {
    const w = item.w;
    const tags = [w.phase !== 'general' ? phaseLabel(w.phase, v) : null, w.plan.origin === 'custom' ? 'Own workout' : null, w.extra ? 'Extra' : null,
      ...[...new Set((w.plan.adjustedBy ?? []).map((r) => ADJUST_LABEL[r]))]].filter(Boolean).join(' · ');
    return (
      <Pressy onPress={() => router.push({ pathname: '/summary/[id]', params: { id: w.id } })} style={styles.item} pressedStyle={{ backgroundColor: color.surfacePressed }}
        accessibilityLabel={`${sessionTitle(w.plan)}, ${w.setsLogged} sets, ${w.durationMin ?? 0} minutes${tags ? `, ${tags}` : ''}`}>
        <View style={[styles.bar, { backgroundColor: kindColor[w.kind] }]} />
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="headline">{sessionTitle(w.plan)}</T>
          {tags ? <T variant="caption" color={color.textMuted} numberOfLines={2}>{tags}</T> : null}
        </View>
        <T variant="footnote" color={color.textMuted} tabular>{w.setsLogged} sets · {w.durationMin ?? '—'} min</T>
        <Icon name="chevron.right" size={14} color={color.textFaint} />
      </Pressy>
    );
  }
  const c = item.c;
  const name = c.type === 'other' ? (c.customName ?? 'Training') : CARDIO_LABEL[c.type];
  const cat = categoryOf(item);
  return (
    <Pressy onLongPress={() => onLongPressTraining(c.id, name)} onPress={() => onLongPressTraining(c.id, name)} style={styles.item}
      accessibilityLabel={`${name}, ${c.durationMin} minutes, ${c.intensity}. Tap for options`}>
      <View style={[styles.bar, { backgroundColor: DOT()[cat] }]} />
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="headline">{name}</T>
        <T variant="caption" color={color.textMuted} numberOfLines={2}>
          {c.rounds ? `${c.rounds} × ${c.roundMin} min` : `${Math.round(c.durationMin)} min`} · {c.intensity}{c.burn ? ` · ${Math.round(c.kcal)} kcal` : ''}{c.notes ? ` · ${c.notes}` : ''}
        </T>
      </View>
    </Pressy>
  );
}

function Lifts() {
  const { data } = useApp();
  const [q, setQ] = useState('');
  const lifts = useMemo(() => {
    const sessions = new Map<string, Set<string>>();
    for (const s of data.logs) if (s.load !== undefined) sessions.set(s.exerciseId, (sessions.get(s.exerciseId) ?? new Set()).add(s.sessionId));
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return [...sessions.entries()].map(([id, set]) => ({ id, name: getExercise(id).name, n: set.size }))
      .filter((l) => words.every((w) => l.name.toLowerCase().includes(w))).sort((a, b) => b.n - a.n);
  }, [data.logs, q]);
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.search}>
        <Icon name="magnifyingglass" size={16} color={color.textMuted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search lifts" placeholderTextColor={color.textFaint} style={styles.searchInput} accessibilityLabel="Search lifts" />
      </View>
      {lifts.length === 0 ? <T variant="footnote" color={color.textMuted}>{q ? 'No lift matches.' : 'Log a weighted set and your lifts show up here.'}</T> : null}
      {lifts.map((l) => (
        <Pressy key={l.id} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: l.id } })} style={styles.item}
          pressedStyle={{ backgroundColor: color.surfacePressed }} accessibilityLabel={`${l.name} history`}>
          <T variant="headline" style={{ flex: 1 }}>{l.name}</T>
          <T variant="footnote" color={color.textMuted} tabular>{l.n} session{l.n === 1 ? '' : 's'}</T>
          <Icon name="chevron.right" size={14} color={color.textFaint} />
        </Pressy>
      ))}
    </View>
  );
}

function Bests() {
  const { data } = useApp();
  const p = data.profile;
  const bests = useMemo(() => (p ? bestsByLift(data.logs, p.ageBand) : []), [data.logs, p]);
  if (!p) return null;
  if (bests.length === 0) return <T variant="footnote" color={color.textMuted}>Your best lifts appear once you log weighted sets.</T>;
  return (
    <View style={{ gap: space.sm }}>
      <T variant="footnote" color={color.textMuted}>Heaviest weight for at least that many reps.{p.ageBand === '18_plus' ? ' Estimated max is a guide, not a test.' : ''}</T>
      {bests.map((b) => (
        <Pressy key={b.exerciseId} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: b.exerciseId } })} style={[styles.item, { flexDirection: 'column', alignItems: 'stretch' }]}
          accessibilityLabel={`${getExercise(b.exerciseId).name} bests: ${REP_TARGETS.filter((n) => b.byReps[n]).map((n) => `${n} reps ${b.byReps[n]!.load}`).join(', ')}`}>
          <T variant="headline">{getExercise(b.exerciseId).name}</T>
          <View style={styles.bests}>
            {REP_TARGETS.map((n) => (
              <View key={n} style={styles.best}>
                <T variant="caption" color={color.textMuted}>{n} rep{n === 1 ? '' : 's'}</T>
                <T variant="subhead" tabular style={{ fontWeight: '600' }}>{b.byReps[n] ? `${b.byReps[n]!.load}` : '—'}</T>
              </View>
            ))}
          </View>
          {b.e1rm ? <T variant="caption" color={color.textFaint} tabular>Est. max ≈ {b.e1rm.value} {p.units}</T> : null}
        </Pressy>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grid: { gap: 2 },
  week: { flexDirection: 'row', gap: 2 },
  slot: { flex: 1 },
  cellHead: { flex: 1, textAlign: 'center', paddingBottom: 4 },
  cell: { height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  cellOn: { backgroundColor: color.surfaceRaised },
  dots: { flexDirection: 'row', gap: 2, height: 6, marginTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  legend: { flexDirection: 'row', gap: space.md, justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface, minHeight: 56 },
  bar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised },
  searchInput: { flex: 1, color: color.text, fontSize: 17, minHeight: 44 },
  bests: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.xs },
  best: { alignItems: 'center', gap: 2, flex: 1 },
}));
