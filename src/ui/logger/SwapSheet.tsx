// Swap an exercise: 3 valid alternatives (same pattern, athlete's equipment + age band, away from today's pain).
// Native iOS page sheet — free, correct motion and swipe-to-dismiss.
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { alternatives, getExercise, type BodyRegion, type Profile } from '../../engine';
import { Button } from '../Button';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { Pressy } from '../Pressy';
import { T } from '../Text';
import { color, GUTTER, radius, space, themed } from '../theme';

interface Props {
  visible: boolean;
  exerciseId: string;
  profile: Profile;
  exclude: string[];
  /** Today's pain region — alternatives avoid it. */
  avoidRegions?: BodyRegion[];
  /** Never-list ids (Pro only — pass nothing without Pro): left out of the options. */
  never?: readonly string[];
  /** Pro: offers "Never show {current} again" alongside the pick. */
  onNever?: (id: string) => void;
  onPick: (id: string) => void;
  onClose: () => void;
}

export function SwapSheet({ visible, exerciseId, profile, exclude, avoidRegions = [], never, onNever, onPick, onClose }: Props) {
  const current = getExercise(exerciseId);
  const options = alternatives(exerciseId, profile, { exclude, avoidRegions, ...(never ? { never } : {}) });
  const [alsoNever, setAlsoNever] = useState(false);
  const pick = (id: string) => {
    haptics.commit();
    if (alsoNever && onNever) onNever(current.id);
    setAlsoNever(false);
    onPick(id);
  };
  return (
    <Modal visible={visible} presentationStyle="pageSheet" animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <T variant="title2">Swap exercise</T>
            <T variant="footnote" color={color.textMuted}>Instead of {current.name}</T>
          </View>
          <Button label="Cancel" kind="ghost" size="md" onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={{ gap: space.sm, paddingBottom: space.xxl }}>
          {options.length === 0 ? (
            <T variant="callout" color={color.textMuted}>No other option fits your equipment for this movement.</T>
          ) : options.map((o) => (
            <Pressy key={o.id} onPress={() => pick(o.id)} style={styles.option}
              pressedStyle={{ backgroundColor: color.surfacePressed }} accessibilityLabel={`Swap to ${o.name}`}>
              <T variant="headline">{o.name}</T>
              {o.cues.map((c) => <T key={c} variant="footnote" color={color.textMuted}>• {c}</T>)}
            </Pressy>
          ))}
        </ScrollView>
        {onNever && options.length > 0 ? (
          <Pressy onPress={() => { haptics.select(); setAlsoNever((v) => !v); }} style={styles.never}
            accessibilityRole="checkbox" accessibilityState={{ checked: alsoNever }} accessibilityLabel={`Never show ${current.name} again`}>
            <Icon name={alsoNever ? 'checkmark.circle.fill' : 'circle'} size={22} color={alsoNever ? color.accent : color.textFaint} />
            <T variant="callout" style={{ flex: 1 }}>Never show {current.name} again</T>
          </Pressy>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg, paddingHorizontal: GUTTER, paddingTop: space.xl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  never: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingBottom: space.xl },
  option: { padding: space.lg, borderRadius: radius.md, backgroundColor: color.surface, gap: 4, borderWidth: 1, borderColor: color.border },
}));
