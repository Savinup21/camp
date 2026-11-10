// Pick an exercise from the catalogue (athlete's equipment + age band). Used by "Log a workout", the Logger's
// "Add exercise" and session editing (D14). Native page sheet — free motion and swipe-to-dismiss.
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { findExercises, type Profile } from '../engine';
import { Button } from './Button';
import { haptic } from './haptics';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, GUTTER, radius, space } from './theme';

export function ExercisePicker({ visible, profile, exclude = [], onPick, onClose }: {
  visible: boolean; profile: Profile; exclude?: string[]; onPick: (id: string) => void; onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const list = findExercises(profile, query, exclude);
  return (
    <Modal visible={visible} presentationStyle="pageSheet" animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.head}>
          <T variant="title2" style={{ flex: 1 }}>Add exercise</T>
          <Button label="Cancel" kind="ghost" size="md" onPress={onClose} />
        </View>
        <View style={styles.search}>
          <Icon name="magnifyingglass" size={16} color={color.textMuted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Search exercises" placeholderTextColor={color.textFaint}
            autoCorrect={false} style={styles.input} accessibilityLabel="Search exercises" />
        </View>
        <ScrollView contentContainerStyle={{ gap: space.sm, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
          {list.length === 0 ? <T variant="callout" color={color.textMuted}>Nothing matches with your equipment.</T> : null}
          {list.map((e) => (
            <Pressy key={e.id} onPress={() => { haptic.select(); setQuery(''); onPick(e.id); }} style={styles.row}
              pressedStyle={{ backgroundColor: color.surfacePressed }} accessibilityLabel={`Add ${e.name}`}>
              <T variant="headline" style={{ flex: 1 }}>{e.name}</T>
              <Icon name="plus.circle" size={20} color={color.accent} />
            </Pressy>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg, paddingHorizontal: GUTTER, paddingTop: space.xl, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised },
  input: { flex: 1, color: color.text, fontSize: 17, minHeight: 44 },
  row: { flexDirection: 'row', alignItems: 'center', padding: space.lg, borderRadius: radius.md, backgroundColor: color.surface },
});
