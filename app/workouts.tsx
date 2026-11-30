// My workouts (free): workouts the athlete built and saved. Start one any day; tap to edit.
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { localToday } from '../src/lib/ids';
import { useApp } from '../src/state/AppData';
import { useStartCustomWorkout } from '../src/state/startCustom';
import { Button } from '../src/ui/Button';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { Pressy } from '../src/ui/Pressy';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

export default function Workouts() {
  const { data } = useApp();
  const { go, saving } = useStartCustomWorkout();
  const saved = data.savedWorkouts ?? [];
  if (!data.profile) return null;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>My workouts</T>
        <Button label="Done" kind="ghost" size="md" onPress={() => router.back()} />
      </View>
      <T variant="callout" color={color.textMuted}>Build a workout once, then start it any day.</T>
      <View style={{ gap: space.sm }}>
        {saved.length === 0 ? <T variant="footnote" color={color.textMuted}>No saved workouts yet.</T> : saved.map((w) => (
          <View key={w.id} style={styles.row}>
            <Pressy onPress={() => { haptics.select(); router.push({ pathname: '/workout-edit', params: { id: w.id } }); }}
              style={{ flex: 1, paddingVertical: space.sm }} accessibilityLabel={`Edit ${w.name}`}>
              <T variant="headline">{w.name}</T>
              <T variant="caption" color={color.textMuted}>{w.exercises.length} {w.exercises.length === 1 ? 'exercise' : 'exercises'}</T>
            </Pressy>
            <Button label="Start" icon="play.fill" size="md" loading={saving} onPress={() => go(localToday(), w.exercises, 'saved')} />
            <Icon name="chevron.right" size={14} color={color.textFaint} />
          </View>
        ))}
      </View>
      <Button label="New workout" icon="plus" kind="secondary" onPress={() => router.push('/workout-edit')} />
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.xs, borderRadius: radius.md, backgroundColor: color.surface, minHeight: 64 },
}));
