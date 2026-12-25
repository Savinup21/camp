// Reorder exercises (FormX's compact drag list): hold the handle and drag; the row follows the finger 1:1 and
// drops where you let go. VoiceOver: each row has "Move up" / "Move down" actions. Logged sets follow by exercise.
import { useState } from 'react';
import { Modal, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Button } from '../Button';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { SPRING } from '../motion';
import { T } from '../Text';
import { color, GUTTER, radius, space, themed } from '../theme';

const ROW = 60;

export interface ReorderItem { index: number; name: string; sets: number }

export function ReorderSheet({ visible, items, onMove, onClose }: {
  visible: boolean; items: ReorderItem[]; onMove: (from: number, to: number) => void; onClose: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.root}>
        <View style={styles.head}>
          <T variant="title3" style={{ flex: 1 }}>Reorder</T>
          <Button label="Done" kind="ghost" size="md" onPress={onClose} />
        </View>
        <T variant="footnote" color={color.textMuted} style={{ paddingHorizontal: GUTTER }}>Hold ≡ and drag. Sets you’ve logged move with their exercise.</T>
        <View style={{ paddingHorizontal: space.md, paddingTop: space.md, height: items.length * ROW + space.md }}>
          {items.map((it, pos) => (
            <Row key={`${it.index}-${it.name}`} item={it} pos={pos} count={items.length}
              onDrop={(to) => { if (to !== pos) onMove(it.index, items[to].index); }} />
          ))}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function Row({ item, pos, count, onDrop }: { item: ReorderItem; pos: number; count: number; onDrop: (to: number) => void }) {
  const dy = useSharedValue(0);
  const lifted = useSharedValue(0);
  const [dragging, setDragging] = useState(false);
  const target = (y: number) => { 'worklet'; return Math.max(0, Math.min(count - 1, pos + Math.round(y / ROW))); };
  const pan = Gesture.Pan()
    .activateAfterLongPress(150)
    .onStart(() => { lifted.value = withSpring(1, SPRING.snappy); runOnJS(setDragging)(true); runOnJS(haptics.select)(); })
    .onUpdate((e) => { dy.value = e.translationY; })
    .onEnd((e) => {
      const to = target(e.translationY);
      dy.value = withSpring((to - pos) * ROW, SPRING.snappy, () => { dy.value = 0; });
      lifted.value = withSpring(0, SPRING.snappy);
      runOnJS(setDragging)(false);
      runOnJS(onDrop)(to);
    })
    .onFinalize(() => { lifted.value = withSpring(0, SPRING.snappy); runOnJS(setDragging)(false); });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: dy.value }, { scale: 1 + lifted.value * 0.03 }],
    zIndex: lifted.value > 0 ? 10 : 0,
    shadowOpacity: lifted.value * 0.3,
  }));
  return (
    <Animated.View style={[styles.row, { top: pos * ROW }, style, dragging ? styles.rowLifted : null]}
      accessible accessibilityLabel={`${item.name}, ${item.sets} sets, position ${pos + 1} of ${count}`}
      accessibilityActions={[{ name: 'up', label: 'Move up' }, { name: 'down', label: 'Move down' }]}
      onAccessibilityAction={(e) => { const to = e.nativeEvent.actionName === 'up' ? pos - 1 : pos + 1; if (to >= 0 && to < count) onDrop(to); }}>
      <GestureDetector gesture={pan}>
        <View style={styles.handle} hitSlop={8}><Icon name="line.3.horizontal" size={20} color={color.textMuted} /></View>
      </GestureDetector>
      <T variant="headline" numberOfLines={1} style={{ flex: 1 }}>{item.name}</T>
      <T variant="footnote" color={color.textFaint}>{item.sets} set{item.sets === 1 ? '' : 's'}</T>
    </Animated.View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: GUTTER, paddingRight: space.sm, paddingTop: space.lg, paddingBottom: space.sm },
  row: {
    position: 'absolute', left: 0, right: 0, height: ROW - 8, flexDirection: 'row', alignItems: 'center', gap: space.sm,
    paddingRight: space.md, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border,
    shadowColor: '#000', shadowRadius: 12, shadowOffset: { width: 0, height: 6 },
  },
  rowLifted: { borderColor: color.accent },
  handle: { width: 48, height: ROW - 8, alignItems: 'center', justifyContent: 'center' },
}));
