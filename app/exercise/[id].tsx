import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { estimate1RM, getExercise } from '../../src/engine';
import { historyFor, topLoad } from '../../src/engine/progression';
import { usePro } from '../../src/purchases/ProProvider';
import { useApp } from '../../src/state/AppData';
import { prefOf, type PrefList } from '../../src/state/prefs';
import { openPaywall } from '../../src/ui/Locked';
import { safely } from '../../src/ui/safely';
import { Card, Chip } from '../../src/ui/controls';
import { shortDate } from '../../src/ui/labels';
import { BlurLock } from '../../src/ui/Locked';
import { Screen } from '../../src/ui/Screen';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';
import { LiftChart, type LiftPoint } from '../../src/ui/LiftChart';

export default function ExerciseHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, actions } = useApp();
  const { pro } = usePro();
  if (!data.profile || !id) return null;
  const ex = getExercise(id);
  const units = data.profile.units;
  const groups = historyFor(id, data.logs);
  const adult = data.profile.ageBand === '18_plus';
  const points: LiftPoint[] = groups.flatMap((sets) => {
    const top = sets.reduce((b, s) => ((s.load ?? 0) > (b.load ?? 0) || ((s.load ?? 0) === (b.load ?? 0) && s.reps > b.reps) ? s : b), sets[0]);
    if (!top.load) return [];
    const e1rm = estimate1RM(top.load, top.reps, data.profile!.ageBand);
    return [{ date: top.completedAt.slice(0, 10), load: top.load, ...(e1rm !== undefined ? { e1rm } : {}) }];
  });
  const sessions = [...groups].reverse();

  const chart = (
    <Card style={{ gap: space.md }}>
      <T variant="headline">Top set</T>
      <LiftChart points={points} units={units} showE1rm={adult} />
    </Card>
  );

  const current = prefOf(data.profile, id);
  const toggle = (list: PrefList) => {
    if (!pro) { openPaywall('history'); return; }
    void safely('update your lists', () => actions.setExercisePref(id, current === list ? null : list));
  };

  return (
    <Screen title={ex.name} edges={['bottom']}>
      {/* Every week / Never (Pro). Exclusive: choosing one clears the other. */}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip label={pro ? '★ Every week' : '★ Every week · Pro'} selected={pro && current === 'favourite'} onPress={() => toggle('favourite')} />
        <Chip label={pro ? '🚫 Never' : '🚫 Never · Pro'} selected={pro && current === 'never'} onPress={() => toggle('never')} />
      </View>
      {pro ? chart : (
        <BlurLock title="See your progress" body="Pro charts your top set over time for every lift." source="history">{chart}</BlurLock>
      )}
      {/* Table view: every session, so the chart is never the only way to read the data. */}
      <View style={{ gap: space.sm }}>
        <T variant="eyebrow" color={color.textMuted}>Sessions</T>
        {sessions.length === 0 ? <T variant="callout" color={color.textMuted}>No sets yet.</T> : sessions.map((sets) => {
          const top = sets.reduce((b, s) => ((s.load ?? 0) > (b.load ?? 0) ? s : b), sets[0]);
          const e1rm = top.load ? estimate1RM(top.load, top.reps, data.profile!.ageBand) : undefined;
          return (
            <Card key={sets[0].sessionId} style={{ gap: 2, paddingVertical: space.md }}>
              <T variant="subhead" style={{ fontWeight: '600' }}>{shortDate(sets[0].completedAt.slice(0, 10))}</T>
              <T variant="footnote" color={color.textMuted} tabular>
                {sets.map((s) => `${s.reps}${s.load !== undefined ? ` × ${s.load}` : ''}`).join('  ·  ')}{topLoad(sets) > 0 ? ` ${units}` : ''}
              </T>
              {e1rm ? <T variant="caption" color={color.textFaint} tabular>Estimated max ≈ {e1rm} {units} (not a test — just a guide)</T> : null}
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
