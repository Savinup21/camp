// One split day (Workouts tab): what's assigned to it, add one you've built, build a new one, or start from the
// day's starter template. ?day=ppl_push. Any day of any split; a day off the athlete's split waits for a switch.
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { getExercise, isSplitDay, SPLIT_LABEL, splitDay, STARTERS } from '../src/engine';
import type { SavedWorkout } from '../src/engine/types';
import { useApp } from '../src/state/AppData';
import { activeSplit, assign } from '../src/state/workoutsBoard';
import { Button } from '../src/ui/Button';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { Pressy } from '../src/ui/Pressy';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

const count = (n: number) => `${n} ${n === 1 ? 'exercise' : 'exercises'}`;

export default function SplitDayScreen() {
  const params = useLocalSearchParams<{ day?: string }>();
  const { data, actions } = useApp();
  if (!data.profile || !isSplitDay(params.day)) return null;
  const id = params.day;
  const day = splitDay(id);
  const onSplit = day.split === activeSplit(data.profile);
  const saved = data.savedWorkouts ?? [];
  const here = saved.filter((w) => w.day === id);
  const rest = saved.filter((w) => w.day !== id);
  const tpl = STARTERS[id];

  const put = (w: SavedWorkout, to: typeof id | null) => {
    void safely(to ? 'assign the workout' : 'remove it from this day', async () => { await actions.saveWorkout(assign(w, to)); return true; })
      .then((ok) => { if (ok) haptics.commit(); });
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <T variant="eyebrow" color={color.textMuted}>{SPLIT_LABEL[day.split]}</T>
          <T variant="title2" accessibilityRole="header">{day.label}</T>
        </View>
        <Button label="Done" kind="ghost" size="md" onPress={() => router.back()} />
      </View>
      <T variant="callout" color={color.textMuted}>
        {day.focus}. {onSplit ? 'On your split now.' : `Used when you switch to ${SPLIT_LABEL[day.split]}.`}
      </T>

      <View style={{ gap: space.sm }}>
        <T variant="eyebrow" color={color.textMuted}>On this day</T>
        {here.length === 0 ? (
          <T variant="footnote" color={color.textMuted}>Nothing yet — {onSplit ? 'Camp’s session fills it' : 'add one below'}.</T>
        ) : here.map((w) => (
          <View key={w.id} style={styles.row}>
            <Pressy onPress={() => router.push({ pathname: '/workout-edit', params: { id: w.id } })} style={{ flex: 1, paddingVertical: space.sm }} accessibilityLabel={`Edit ${w.name}`}>
              <T variant="headline" numberOfLines={1}>{w.name}</T>
              <T variant="caption" color={color.textMuted}>{count(w.exercises.length)}</T>
            </Pressy>
            <Pressy onPress={() => put(w, null)} style={styles.icon} accessibilityLabel={`Take ${w.name} off ${day.label}`}>
              <Icon name="minus.circle" size={20} color={color.textMuted} />
            </Pressy>
          </View>
        ))}
        {here.length > 1 ? <T variant="caption" color={color.textFaint}>Several on one day rotate week to week.</T> : null}
      </View>

      <View style={{ gap: space.sm }}>
        <T variant="eyebrow" color={color.textMuted}>Starter template</T>
        <View style={styles.tpl}>
          <T variant="headline">{tpl.name}</T>
          {tpl.exercises.map((e) => (
            <T key={e.exerciseId} variant="footnote" color={color.textMuted}>{getExercise(e.exerciseId).name} · {e.sets} × {e.reps}</T>
          ))}
          <Button label="Use this template" icon="doc.on.doc" size="md" kind="secondary"
            onPress={() => { haptics.select(); router.push({ pathname: '/workout-edit', params: { day: id, template: id } }); }} />
          <T variant="caption" color={color.textFaint}>Opens as a copy — change anything, add your weights, then save.</T>
        </View>
      </View>

      <Button label={`New workout for ${day.label}`} icon="plus" onPress={() => { haptics.select(); router.push({ pathname: '/workout-edit', params: { day: id } }); }} />

      {rest.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <T variant="eyebrow" color={color.textMuted}>Add one you’ve built</T>
          {rest.map((w) => {
            const from = w.day ? splitDay(w.day) : null;
            return (
              <Pressy key={w.id} onPress={() => put(w, id)} style={styles.row} pressedStyle={{ backgroundColor: color.surfacePressed }}
                accessibilityRole="button" accessibilityLabel={`Put ${w.name} on ${day.label}${from ? `, moves it from ${from.label}` : ''}`}>
                <View style={{ flex: 1, paddingVertical: space.sm }}>
                  <T variant="subhead" style={{ fontWeight: '600' }} numberOfLines={1}>{w.name}</T>
                  <T variant="caption" color={color.textMuted}>{count(w.exercises.length)}{from ? ` · now on ${from.label} (${SPLIT_LABEL[from.split]})` : ''}</T>
                </View>
                <Icon name="plus.circle.fill" size={22} color={color.accent} />
              </Pressy>
            );
          })}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.md, backgroundColor: color.surface, minHeight: 60 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tpl: { gap: 6, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface },
}));
