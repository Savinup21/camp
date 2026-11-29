// Every week / Never lists (Pro). Every week: Camp places each one at least once a week when it's safe.
// Never: Camp never picks it (a safety swap still may, and says so). The lists are exclusive.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { getExercise } from '../src/engine';
import { usePro } from '../src/purchases/ProProvider';
import { useApp } from '../src/state/AppData';
import type { PrefList } from '../src/state/prefs';
import { Button } from '../src/ui/Button';
import { ExercisePicker } from '../src/ui/ExercisePicker';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { LockedCard } from '../src/ui/Locked';
import { Pressy } from '../src/ui/Pressy';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

const COPY: Record<PrefList, { title: string; body: string; empty: string }> = {
  favourite: {
    title: 'Every week',
    body: 'Camp puts each of these in your plan at least once a week, when it’s safe. Heavy leg lifts only go on days that already have heavy legs.',
    empty: 'Nothing yet. Add the lifts you want every week.',
  },
  never: {
    title: 'Never',
    body: 'Camp won’t pick these. If one is the only safe swap on a pain day, it may still be used, and the session says so.',
    empty: 'Nothing yet. Add lifts you don’t want in your plan.',
  },
};

const nameOf = (id: string) => { try { return getExercise(id).name; } catch { return id; } };

export default function ExercisePrefs() {
  const params = useLocalSearchParams<{ list?: string }>();
  const list: PrefList = params.list === 'never' ? 'never' : 'favourite';
  const { data, actions } = useApp();
  const { pro } = usePro();
  const [picker, setPicker] = useState(false);
  const p = data.profile;
  if (!p) return null;
  const ids = (list === 'favourite' ? p.favourites : p.never) ?? [];
  const copy = COPY[list];
  const set = (id: string, to: PrefList | null) => safely('update your list', () => actions.setExercisePref(id, to));

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>{copy.title}</T>
        <Button label="Done" kind="ghost" size="md" onPress={() => router.back()} />
      </View>
      <T variant="callout" color={color.textMuted}>{copy.body}</T>
      {!pro ? (
        <LockedCard title="Your lifts, your way" body="Pro lets you keep lifts in every week, or out of your plan for good. Your lists are kept while Pro is off." source="settings" />
      ) : null}
      <View style={{ gap: space.sm }}>
        {ids.length === 0 ? <T variant="footnote" color={color.textMuted}>{copy.empty}</T> : ids.map((id) => (
          <View key={id} style={styles.row}>
            <Icon name={list === 'favourite' ? 'star.fill' : 'nosign'} size={18} color={list === 'favourite' ? color.accent : color.textMuted} />
            <T variant="headline" style={{ flex: 1 }}>{nameOf(id)}</T>
            <Pressy onPress={() => { haptics.select(); void set(id, null); }} style={styles.remove} accessibilityLabel={`Remove ${nameOf(id)}`}>
              <Icon name="minus.circle.fill" size={22} color={color.danger} />
            </Pressy>
          </View>
        ))}
      </View>
      {pro ? <Button label="Add exercise" icon="plus" kind="secondary" onPress={() => setPicker(true)} /> : null}
      <ExercisePicker visible={picker} profile={p} exclude={ids} never={p.never}
        onPick={(id) => { setPicker(false); void set(id, list); }} onClose={() => setPicker(false)} />
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingVertical: space.xs, borderRadius: radius.md, backgroundColor: color.surface, minHeight: 56 },
  remove: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
}));
