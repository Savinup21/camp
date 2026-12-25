// Draft plate (FormX): the estimated (or re-used, or edited) meal before it's logged. Fix each portion with the
// slider (macros follow), rename or remove what's wrong, add what's missing, name the meal, pick the meal and day,
// then log it as one meal. Nothing is written until "Log meal". Close keeps the plate to resume from Fuel.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { track } from '../src/analytics/track';
import { nowIso } from '../src/db/driver';
import { addDays } from '../src/engine';
import { localToday, newId } from '../src/lib/ids';
import { mealForHour } from '../src/nutrition/day';
import { COOKING_LABEL } from '../src/nutrition/photoLogic';
import { plateEntries, plateRange, plateTotals, PORTION_MIN, PORTION_STEP, portionMax, type PlateItem } from '../src/nutrition/plate';
import { MEALS, type Meal } from '../src/nutrition/types';
import { useApp } from '../src/state/AppData';
import { usePlateDraft } from '../src/state/PlateDraft';
import { Button } from '../src/ui/Button';
import { Card, Segmented } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { MEAL_LABEL } from '../src/ui/premium/NutritionSection';
import { PortionSlider } from '../src/ui/PortionSlider';
import { Pressy } from '../src/ui/Pressy';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

const MACRO = () => ({ kcal: color.text, protein: color.chartLine2, carbs: color.warning, fat: color.success });
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function PlateScreen() {
  const { actions } = useApp();
  const plate = usePlateDraft();
  const { draft } = plate;
  const insets = useSafeAreaInsets();
  const today = localToday();
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const meal: Meal = draft.meal ?? mealForHour(new Date().getHours());
  const date = draft.date ?? today;
  const totals = useMemo(() => plateTotals(draft.items), [draft.items]);
  // Portion uncertainty from the estimate, shown only when it's a real spread.
  const range = useMemo(() => plateRange(draft.items), [draft.items]);
  const showRange = range.high - range.low >= Math.max(40, totals.kcal * 0.08);
  const analyzing = draft.status === 'analyzing';
  const editing = !!draft.edit;
  const canLog = draft.status === 'draft' && draft.items.some((i) => i.name.trim() && (i.grams > 0 || i.kcal > 0));
  const low = draft.items.some((i) => i.confidence === 'low');

  const close = () => router.back();
  const discard = () => Alert.alert(editing ? 'Discard changes?' : 'Discard this plate?', editing ? 'The meal stays as it was logged.' : 'Nothing has been logged yet.', [
    { text: 'Keep editing', style: 'cancel' },
    { text: 'Discard', style: 'destructive', onPress: () => { plate.discard(); router.back(); } },
  ]);

  const log = async () => {
    if (!canLog) return;
    setSaving(true);
    // An edit writes fresh entries under a new plate id and soft-deletes the old ones (they still sync as deleted).
    const plateId = newId();
    const entries = plateEntries(draft.items, { date, meal, name: draft.name, plateId, loggedAt: draft.edit?.loggedAt ?? nowIso(), id: () => newId() });
    const ok = await safely(editing ? 'save that meal' : 'log that meal', async () => {
      await actions.logFoods(entries, draft.edit?.ids ?? []);
      return true;
    });
    if (!ok) { setSaving(false); return; }
    if (draft.origin === 'photo' || draft.origin === 'text') track('food_photo_estimated', { items: draft.items.length, logged: entries.length, text: draft.origin === 'text' });
    track('food_logged', { source: draft.origin === 'edit' ? 'edit' : draft.origin ?? 'plate', meal, items: entries.length });
    haptics.commit();
    plate.discard();
    router.back();
  };

  return (
    <View style={styles.root}>
      <View style={[styles.head, { paddingTop: space.lg }]}>
        <Pressy onPress={close} accessibilityLabel="Close — keeps this plate for later" style={styles.round}>
          <Icon name="chevron.down" size={15} color={color.textMuted} weight="bold" />
        </Pressy>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T variant="eyebrow" color={color.textMuted}>Nutrition lab</T>
          <T variant="headline" accessibilityRole="header">{editing ? 'Edit meal' : 'Draft plate'}</T>
        </View>
        <Pressy onPress={discard} accessibilityLabel={editing ? 'Discard changes' : 'Discard plate'} style={styles.round}>
          <Icon name="trash" size={15} color={color.textMuted} />
        </Pressy>
      </View>

      {(draft.origin === 'photo' || draft.origin === 'text') && draft.status === 'draft' && draft.items.length > 0 ? (
        <View style={styles.meta} accessible accessibilityLabel={`Estimate. ${low ? 'Some items are unsure. ' : ''}Check every item before logging.`}>
          <View style={[styles.metaDot, { backgroundColor: low ? color.warning : color.accent }]} />
          <T variant="caption" color={color.textMuted} style={{ flex: 1 }}>
            {draft.origin === 'text' ? 'Estimated from your description' : 'Estimated from your photo'} · check every item{low ? ' · some are unsure' : ''}
          </T>
          <T variant="caption" color={color.textFaint} tabular>{draft.items.length} item{draft.items.length === 1 ? '' : 's'}</T>
        </View>
      ) : null}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {analyzing ? (
          <>
            <View style={styles.analysing} accessibilityLiveRegion="polite">
              <ActivityIndicator color={color.textMuted} />
              <T variant="callout" color={color.textMuted}>Identifying ingredients…</T>
            </View>
            {[0, 1, 2].map((i) => <SkeletonCard key={i} />)}
          </>
        ) : null}

        {draft.status === 'error' ? (
          <Card style={{ gap: space.sm, alignItems: 'center' }}>
            <Icon name="exclamationmark.triangle" size={24} color={color.warning} />
            <T variant="headline">Couldn’t estimate that</T>
            <T variant="footnote" color={color.textMuted} center accessibilityLiveRegion="polite">{draft.error}</T>
            <View style={{ flexDirection: 'row', gap: space.sm, alignSelf: 'stretch' }}>
              {draft.photos.length > 0 || draft.hint ? <Button label="Retry" size="md" style={{ flex: 1 }} onPress={() => { void plate.retry(); }} /> : null}
              <Button label="Change photo" kind="secondary" size="md" style={{ flex: 1 }} onPress={() => router.replace({ pathname: '/food-photo', params: { date } })} />
            </View>
            <Button label="Add items yourself" kind="ghost" size="md" onPress={() => setAdding(true)} />
          </Card>
        ) : null}

        {draft.status === 'draft' && draft.items.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="fork.knife" size={32} color={color.textFaint} />
            <T variant="headline" color={color.textMuted}>No food found</T>
            <T variant="footnote" color={color.textFaint} center>Add it below, or go back and add a description.</T>
          </View>
        ) : null}

        {!analyzing && draft.status === 'draft' ? draft.items.map((i) => (
          <ItemCard key={i.id} item={i} onGrams={(g) => plate.setGrams(i.id, g)} onRename={(n) => plate.rename(i.id, n)} onSwap={(n) => { plate.swap(i.id, n); haptics.select(); }}
            onRemove={() => { plate.remove(i.id); haptics.select(); }} />
        )) : null}

        {!analyzing && draft.status === 'draft' ? (
          <Pressy onPress={() => setAdding(true)} style={styles.addBtn} accessibilityRole="button" accessibilityLabel="Add a missing item">
            <Icon name="plus.circle" size={18} color={color.textMuted} />
            <T variant="subhead" color={color.textMuted} style={{ fontWeight: '600' }}>Add missing item</T>
          </Pressy>
        ) : null}
      </ScrollView>

      {draft.status === 'draft' ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
          <View style={styles.totals} accessible accessibilityLabel={`Total ${totals.kcal} calories${showRange ? `, likely between ${range.low} and ${range.high}` : ''}, protein ${totals.protein} grams, carbs ${totals.carbs} grams, fat ${totals.fat} grams`}>
            <View style={{ flex: 1 }}>
              <T variant="title2" tabular style={{ fontWeight: '800' }}>{totals.kcal.toLocaleString()}</T>
              <T variant="caption" color={color.textFaint} tabular>{showRange ? `kcal · likely ${range.low.toLocaleString()}–${range.high.toLocaleString()}` : 'kcal total'}</T>
            </View>
            {([['P', totals.protein, MACRO().protein], ['C', totals.carbs, MACRO().carbs], ['F', totals.fat, MACRO().fat]] as const).map(([l, v, c]) => (
              <View key={l} style={{ alignItems: 'center', minWidth: 48 }}>
                <T variant="subhead" tabular color={c} style={{ fontWeight: '700' }}>{v}g</T>
                <T variant="caption" color={color.textFaint}>{l}</T>
              </View>
            ))}
          </View>
          <TextInput value={draft.name} onChangeText={(name) => plate.setMeta({ name })} placeholder="Name this meal — optional" placeholderTextColor={color.textFaint}
            maxLength={80} returnKeyType="done" style={styles.nameInput} accessibilityLabel="Meal name, optional" />
          <Segmented options={MEALS.map((m) => ({ value: m, label: MEAL_LABEL[m] }))} value={meal} onChange={(m) => plate.setMeta({ meal: m })} />
          {!editing ? (
            <Segmented options={[{ value: addDays(today, -1), label: 'Yesterday' }, { value: today, label: 'Today' }, { value: addDays(today, 1), label: 'Tomorrow' }]}
              value={[addDays(today, -1), today, addDays(today, 1)].includes(date) ? date : today} onChange={(d) => plate.setMeta({ date: d })} />
          ) : null}
          <Button label={editing ? 'Save meal' : 'Log meal'} icon="checkmark" disabled={!canLog} loading={saving} onPress={() => { void log(); }} />
        </View>
      ) : null}

      <AddItemSheet visible={adding} onClose={() => setAdding(false)} onAdd={(item) => { plate.add(item); haptics.select(); }} />
    </View>
  );
}

const BASIS_TAG = { label: 'FROM LABEL', usda: 'USDA-CHECKED', estimate: null } as const;

function ItemCard({ item, onGrams, onRename, onRemove, onSwap }: {
  item: PlateItem; onGrams: (g: number) => void; onRename: (n: string) => void; onRemove: () => void; onSwap: (n: number) => void;
}) {
  const c = MACRO();
  const est = item.estimate;
  const facts = [est?.portion, est?.cooking ? COOKING_LABEL[est.cooking] : null].filter(Boolean).join(' · ');
  const tag = est ? BASIS_TAG[est.basis] : null;
  const lowG = est ? Math.round(item.grams * est.low) : 0;
  const highG = est ? Math.round(item.grams * est.high) : 0;
  const cells = [
    { label: 'kcal', value: item.kcal, unit: '', tint: c.kcal },
    { label: 'Protein', value: item.proteinG, unit: 'g', tint: c.protein },
    { label: 'Carbs', value: item.carbsG, unit: 'g', tint: c.carbs },
    { label: 'Fat', value: item.fatG, unit: 'g', tint: c.fat },
  ];
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <TextInput value={item.name} onChangeText={onRename} maxLength={60} style={styles.itemName} accessibilityLabel="Item name" />
        {est?.hidden ? <View style={styles.unsure}><T variant="caption" color={color.warning} style={styles.tagText}>ASSUMED</T></View>
          : item.confidence === 'low' ? <View style={styles.unsure}><T variant="caption" color={color.warning} style={styles.tagText}>UNSURE</T></View>
          : tag ? <View style={styles.checked}><T variant="caption" color={color.success} style={styles.tagText}>{tag}</T></View> : null}
        <Pressy onPress={onRemove} accessibilityLabel={`Remove ${item.name}`} style={styles.remove}>
          <Icon name="xmark" size={13} color={color.textMuted} weight="bold" />
        </Pressy>
      </View>
      {facts || est?.hidden ? (
        <T variant="caption" color={color.textMuted}>
          {est?.hidden ? `Not visible — likely used in cooking. Remove it if not.${facts ? ` · ${facts}` : ''}` : facts}
        </T>
      ) : null}
      <View style={styles.cells} accessible accessibilityLabel={`${item.kcal} calories, protein ${fmt(item.proteinG)} grams, carbs ${fmt(item.carbsG)} grams, fat ${fmt(item.fatG)} grams`}>
        {cells.map((x) => (
          <View key={x.label} style={styles.cell}>
            <T variant="subhead" tabular color={x.tint} style={{ fontWeight: '700' }}>{fmt(x.value)}{x.unit}</T>
            <T variant="caption" color={color.textFaint}>{x.label}</T>
          </View>
        ))}
      </View>
      <View style={styles.portionHead}>
        <T variant="footnote" color={color.textMuted}>Portion</T>
        <View style={styles.stepRow}>
          <Pressy onPress={() => onGrams(Math.max(PORTION_MIN, item.grams - PORTION_STEP))} style={styles.step} accessibilityLabel={`Less ${item.name}`}>
            <Icon name="minus" size={12} color={color.text} weight="bold" />
          </Pressy>
          <T variant="subhead" tabular style={{ fontWeight: '700', minWidth: 56, textAlign: 'center' }}>{item.grams} g</T>
          <Pressy onPress={() => onGrams(Math.min(portionMax(item), item.grams + PORTION_STEP))} style={styles.step} accessibilityLabel={`More ${item.name}`}>
            <Icon name="plus" size={12} color={color.text} weight="bold" />
          </Pressy>
        </View>
      </View>
      <PortionSlider value={item.grams} min={PORTION_MIN} max={portionMax(item)} step={PORTION_STEP} onChange={onGrams} label={`${item.name} portion`} />
      {est && highG - lowG >= 10 ? (
        <T variant="caption" color={color.textFaint} tabular>Photo suggests {lowG}–{highG} g</T>
      ) : null}
      {est && est.alternatives.length > 0 ? (
        <View style={styles.alts}>
          <T variant="caption" color={color.textMuted}>Not right?</T>
          {est.alternatives.map((a, n) => (
            <Pressy key={a.name} onPress={() => onSwap(n)} style={styles.alt} pressedStyle={{ backgroundColor: color.surfacePressed }}
              accessibilityRole="button" accessibilityLabel={`Change to ${a.name}, about ${Math.round((a.per100.kcal * item.grams) / 100)} calories at this portion`}>
              <T variant="caption" style={{ fontWeight: '600' }} numberOfLines={1}>{a.name}</T>
            </Pressy>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function SkeletonCard() {
  return (
    <View style={[styles.card, { gap: space.md }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={[styles.bone, { width: '55%', height: 16 }]} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>{[0, 1, 2, 3].map((i) => <View key={i} style={[styles.bone, { flex: 1, height: 36 }]} />)}</View>
      <View style={[styles.bone, { height: 6 }]} />
    </View>
  );
}

const num = (s: string) => { const v = Number(s.replace(',', '.')); return s.trim() !== '' && Number.isFinite(v) && v >= 0 ? v : null; };

function AddItemSheet({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (i: Omit<PlateItem, 'id' | 'base' | 'source'>) => void }) {
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('100');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const valid = name.trim().length > 0 && (num(kcal) ?? 0) > 0;
  const reset = () => { setName(''); setGrams('100'); setKcal(''); setP(''); setC(''); setF(''); };
  const add = () => {
    if (!valid) return;
    onAdd({ name: name.trim(), grams: Math.max(1, num(grams) ?? 100), kcal: num(kcal) ?? 0, proteinG: num(p) ?? 0, carbsG: num(c) ?? 0, fatG: num(f) ?? 0 });
    reset();
    onClose();
  };
  const field = (label: string, value: string, set: (s: string) => void, a11y: string, flex = 1) => (
    <View style={{ flex, gap: 4 }}>
      <T variant="caption" color={color.textMuted} style={{ fontWeight: '600' }}>{label}</T>
      <TextInput value={value} onChangeText={set} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={color.textFaint} style={styles.field} accessibilityLabel={a11y} />
    </View>
  );
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView style={styles.root} contentContainerStyle={[styles.list, { paddingTop: space.xl }]} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>Add item</T>
          <Button label="Cancel" kind="ghost" size="md" onPress={() => { reset(); onClose(); }} />
        </View>
        <View style={{ gap: 4 }}>
          <T variant="caption" color={color.textMuted} style={{ fontWeight: '600' }}>Name</T>
          <TextInput value={name} onChangeText={setName} placeholder="e.g. Olive oil" placeholderTextColor={color.textFaint} maxLength={60} autoFocus style={styles.field} accessibilityLabel="Item name" />
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {field('Weight (g)', grams, setGrams, 'Weight in grams')}
          {field('Calories', kcal, setKcal, 'Calories in kcal')}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {field('Protein (g)', p, setP, 'Protein in grams')}
          {field('Carbs (g)', c, setC, 'Carbs in grams')}
          {field('Fat (g)', f, setF, 'Fat in grams')}
        </View>
        <Button label="Add to plate" icon="plus" disabled={!valid} onPress={add} />
      </ScrollView>
    </Modal>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: GUTTER, paddingBottom: space.md },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginHorizontal: GUTTER, marginBottom: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: color.surface },
  metaDot: { width: 7, height: 7, borderRadius: 4 },
  list: { paddingHorizontal: GUTTER, paddingBottom: space.xl, gap: space.md },
  analysing: { flexDirection: 'row', alignItems: 'center', gap: space.sm, justifyContent: 'center', paddingVertical: space.md },
  empty: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl },
  card: { padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface, gap: space.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  itemName: { flex: 1, minHeight: 40, color: color.text, fontSize: 17, fontWeight: '600' },
  unsure: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: `${color.warning}22` },
  checked: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: `${color.success}22` },
  alts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: space.xs },
  alt: { paddingHorizontal: space.sm, minHeight: 32, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: color.surfaceRaised, maxWidth: 180 },
  tagText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  remove: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceRaised },
  cells: { flexDirection: 'row', gap: space.sm },
  cell: { flex: 1, alignItems: 'center', paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: color.surfaceRaised },
  portionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xs },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  step: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceRaised },
  bone: { borderRadius: 6, backgroundColor: color.surfaceRaised },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 52, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: color.border },
  footer: { gap: space.sm, paddingHorizontal: GUTTER, paddingTop: space.md, borderTopWidth: 1, borderTopColor: color.border, backgroundColor: color.bg },
  totals: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  nameInput: { minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surface, color: color.text, fontSize: 16 },
  field: { minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17 },
}));
