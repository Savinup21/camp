// Change fight training for THIS week only — move a day, drop it, or add one. The plan regenerates around it.
// Days only: how hard it is gets asked in the daily check-in.
// Edit mode: ?weekStart&sessionId   Add mode: ?weekStart&weekday
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { track } from '../src/analytics/track';
import { addDays } from '../src/engine';
import type { Weekday , WeekOverride } from '../src/engine';
import { localToday } from '../src/lib/ids';
import { useApp } from '../src/state/AppData';
import { flash } from '../src/state/flash';
import { planWeek, useAdjustMode, useWeek, type WeekPlan } from '../src/state/plan';
import { describeWeekChange } from '../src/state/weekChange';
import { Button } from '../src/ui/Button';
import { Segmented } from '../src/ui/controls';
import { haptic } from '../src/ui/haptics';
import { DAY_LETTER, shortDate } from '../src/ui/labels';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, space } from '../src/ui/theme';

export default function WeekEdit() {
  const { weekStart, sessionId, weekday } = useLocalSearchParams<{ weekStart: string; sessionId?: string; weekday?: string }>();
  const week = useWeek(weekStart);
  const { data, actions } = useApp();
  const mode = useAdjustMode();
  const original = sessionId ? week?.sport.find((s) => s.id === sessionId) : undefined;
  const adding = !sessionId;
  const [day, setDay] = useState<Weekday>(original?.weekday ?? (Number(weekday ?? 0) as Weekday));
  const [saving, setSaving] = useState(false);

  if (!week || (!adding && !original)) {
    return (
      <View style={styles.root}>
        <T variant="title3">That session’s gone</T>
        <T variant="footnote" color={color.textMuted}>It was changed or removed. Close this and pick it again from the Week tab.</T>
        <Button label="Close" kind="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  /** Stored as a one-week op (move / add / drop) — the recurring schedule is never touched. */
  const save = async (o: Omit<WeekOverride, 'id' | 'weekStart'>, change: 'added' | 'moved' | 'removed') => {
    setSaving(true);
    // "What changed" — the lifts that can still move (today on, not started) before vs after.
    const today = localToday();
    const open = (w: WeekPlan | null) => (w?.sessions ?? []).filter((s) => s.date >= today && w?.status[s.id] === 'planned');
    const after = planWeek({ ...data, overrides: [...data.overrides, { ...o, id: 'preview', weekStart }] }, weekStart, mode, today);
    const message = data.profile ? describeWeekChange(o, week?.sport ?? [], open(week), open(after), data.profile.sport) : null;
    const ok = await safely('update this week', async () => { await actions.addWeekOverride({ ...o, weekStart }); return true; });
    if (!ok) { setSaving(false); return; }
    if (message) flash.set(`week:${weekStart}`, message);
    track('week_changed', { type: change });
    haptic.commit();
    router.back();
  };

  const taken = new Set(week.sport.filter((s) => s.id !== sessionId).map((s) => s.weekday));
  const clash = taken.has(day);

  return (
    <View style={styles.root}>
      <View style={{ gap: 2 }}>
        <T variant="title3">{adding ? 'Add training this week' : 'Move training this week'}</T>
        <T variant="footnote" color={color.textMuted}>Week of {shortDate(weekStart)} only — your usual days stay the same.</T>
      </View>
      <Segmented options={DAY_LETTER.map((l, i) => ({ value: i, label: l }))} value={day} onChange={(d) => setDay(d as Weekday)} size="lg" />
      {clash ? <T variant="footnote" color={color.textMuted}>You already train that day — this adds a second session.</T> : null}
      <Button
        label={adding ? 'Add and update plan' : 'Move and update plan'}
        loading={saving}
        disabled={!adding && day === original?.weekday}
        onPress={() => adding
          ? save({ op: 'add', weekday: day, intensity: 'varies', timeOfDay: 'pm' }, 'added')
          : save({ op: 'move', sportSessionId: sessionId, weekday: day }, 'moved')}
      />
      {!adding && original ? (() => {
        const date = addDays(weekStart, original.weekday);
        return date <= localToday() ? (
          <Button label="Log this session" kind="secondary" size="md" icon="checkmark" onPress={() => router.replace({ pathname: '/cardio-log', params: { date, sportSessionId: original.id } })} />
        ) : null;
      })() : null}
      {!adding ? (
        <Button label="Not training this week" kind="danger" size="md" onPress={() => save({ op: 'drop', sportSessionId: sessionId }, 'removed')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: color.bg, paddingHorizontal: GUTTER, paddingTop: space.xl, paddingBottom: space.xxl, gap: space.md },
});
