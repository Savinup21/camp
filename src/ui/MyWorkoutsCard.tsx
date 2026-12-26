// Always on Today (user request 2026-12-25): create a workout, or start one you built. "I'll build my own"
// athletes with nothing built yet get the first-workout prompt instead.
import { router } from 'expo-router';
import { View } from 'react-native';
import { localToday } from '../lib/ids';
import { useApp } from '../state/AppData';
import { useStartCustomWorkout } from '../state/startCustom';
import { Button } from './Button';
import { Card } from './controls';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, space, themed } from './theme';

export function MyWorkoutsCard() {
  const { data } = useApp();
  const { go, saving } = useStartCustomWorkout();
  const saved = data.savedWorkouts ?? [];
  const own = data.profile?.planStyle === 'own';
  const create = () => { haptics.select(); router.push('/workout-edit'); };
  if (own && saved.length === 0) {
    return (
      <Card style={{ gap: space.sm }}>
        <View style={styles.head}>
          <Icon name="hammer.fill" size={18} color={color.accent} />
          <T variant="headline" style={{ flex: 1 }}>Build your first workout</T>
        </View>
        <T variant="footnote" color={color.textMuted}>Pick the exercises and the weights. Camp puts it on your lifting days and keeps heavy work off your hard days. Until then, Camp’s session fills the day.</T>
        <Button label="Create workout" icon="plus" onPress={create} />
      </Card>
    );
  }
  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.head}>
        <T variant="headline" style={{ flex: 1 }}>Your workouts</T>
        {saved.length > 0 ? (
          <Pressy onPress={() => router.navigate('/workouts')} accessibilityLabel="All my workouts" style={styles.link}>
            <T variant="subhead" color={color.accent}>All</T>
          </Pressy>
        ) : null}
      </View>
      {saved.slice(0, 3).map((w) => (
        <View key={w.id} style={styles.row}>
          <Pressy onPress={() => router.push({ pathname: '/workout-edit', params: { id: w.id } })} style={{ flex: 1, paddingVertical: space.xs }} accessibilityLabel={`Edit ${w.name}`}>
            <T variant="subhead" style={{ fontWeight: '600' }} numberOfLines={1}>{w.name}</T>
            <T variant="caption" color={color.textMuted}>{w.exercises.length} {w.exercises.length === 1 ? 'exercise' : 'exercises'}</T>
          </Pressy>
          <Button label="Start" icon="play.fill" size="md" kind="secondary" loading={saving} onPress={() => go(localToday(), w.exercises, 'saved')} />
        </View>
      ))}
      <Button label="Create workout" icon="plus" kind={saved.length ? 'ghost' : 'secondary'} size="md" onPress={create} />
    </Card>
  );
}

const styles = themed(() => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
}));
