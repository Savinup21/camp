// Meal detail (FormX's MealDetailSheet): what was in a logged meal, item by item, with log again / edit / remove.
import { Modal, ScrollView, View } from 'react-native';
import type { MealGroup } from '../../nutrition/plate';
import { Button } from '../Button';
import { T } from '../Text';
import { color, GUTTER, radius, space, themed } from '../theme';

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function MealDetailSheet({ meal, mealLabel, dayLabel, canEdit, onClose, onRelog, onEdit, onRemove }: {
  meal: MealGroup | null; mealLabel: string; dayLabel: string; canEdit: boolean;
  onClose: () => void; onRelog: () => void; onEdit: () => void; onRemove: () => void;
}) {
  const macro = { protein: color.chartLine2, carbs: color.warning, fat: color.success };
  return (
    <Modal visible={!!meal} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {meal ? (
        <ScrollView style={styles.root} contentContainerStyle={styles.content}>
          <View style={styles.head}>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="title2" accessibilityRole="header">{meal.name}</T>
              <T variant="footnote" color={color.textMuted}>{dayLabel} · {time(meal.loggedAt)} · {mealLabel}{meal.photo ? ' · estimate' : ''}</T>
            </View>
            <Button label="Done" kind="ghost" size="md" onPress={onClose} />
          </View>

          <View style={styles.totals} accessible accessibilityLabel={`${meal.totals.kcal} calories, protein ${meal.totals.protein} grams, carbs ${meal.totals.carbs} grams, fat ${meal.totals.fat} grams`}>
            <View style={styles.cell}><T variant="title3" tabular style={{ fontWeight: '800' }}>{meal.totals.kcal.toLocaleString()}</T><T variant="caption" color={color.textFaint}>kcal</T></View>
            <View style={styles.cell}><T variant="title3" tabular color={macro.protein} style={{ fontWeight: '700' }}>{meal.totals.protein}g</T><T variant="caption" color={color.textFaint}>Protein</T></View>
            <View style={styles.cell}><T variant="title3" tabular color={macro.carbs} style={{ fontWeight: '700' }}>{meal.totals.carbs}g</T><T variant="caption" color={color.textFaint}>Carbs</T></View>
            <View style={styles.cell}><T variant="title3" tabular color={macro.fat} style={{ fontWeight: '700' }}>{meal.totals.fat}g</T><T variant="caption" color={color.textFaint}>Fat</T></View>
          </View>

          <View style={styles.card}>
            <T variant="eyebrow" color={color.textMuted}>{meal.entries.length} item{meal.entries.length === 1 ? '' : 's'}</T>
            {meal.entries.map((e) => (
              <View key={e.id} style={styles.item}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="subhead" numberOfLines={2}>{e.name}</T>
                  <T variant="caption" color={color.textMuted} tabular>{Math.round(e.grams)} g · P {Math.round(e.proteinG)} · C {Math.round(e.carbsG)} · F {Math.round(e.fatG)}</T>
                </View>
                <T variant="callout" tabular style={{ fontWeight: '600' }}>{Math.round(e.kcal)}</T>
              </View>
            ))}
          </View>

          <Button label="Log again today" icon="arrow.clockwise" onPress={onRelog} />
          {canEdit ? <Button label="Edit meal" kind="secondary" icon="pencil" onPress={onEdit} /> : null}
          <Button label="Remove meal" kind="ghost" size="md" onPress={onRemove} />
        </ScrollView>
      ) : null}
    </Modal>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.xl, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  totals: { flexDirection: 'row', gap: space.sm },
  cell: { flex: 1, alignItems: 'center', paddingVertical: space.md, borderRadius: radius.md, backgroundColor: color.surface, gap: 2 },
  card: { padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface, gap: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
}));
