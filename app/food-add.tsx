// Add food (Nutrition): search USDA FoodData Central (offline: foods you've used before) → pick a portion →
// log. Or enter a custom food. Every entry is written to SQLite the moment it's logged.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, TextInput, View } from 'react-native';
import { track } from '../src/analytics/track';
import { getDb } from '../src/db/client';
import { recentFoods, touchFood } from '../src/db/repos';
import { mentionsWeightCut, portion, WEIGHT_CUT_MESSAGE } from '../src/engine';
import { localToday, newId } from '../src/lib/ids';
import { nowIso } from '../src/db/driver';
import { mealForHour } from '../src/nutrition/day';
import { searchFoods } from '../src/nutrition/search';
import { MEALS, type Food, type FoodEntry, type Meal } from '../src/nutrition/types';
import { useApp } from '../src/state/AppData';
import { usePro } from '../src/purchases/ProProvider';
import { openPaywall } from '../src/ui/Locked';
import { PRO, ProBadge } from '../src/ui/pro';
import { Button } from '../src/ui/Button';
import { Card, Chip, Segmented, Stepper } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { MEAL_LABEL } from '../src/ui/premium/NutritionSection';
import { Pressy } from '../src/ui/Pressy';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../src/ui/theme';

const MEAL_OPTIONS = MEALS.map((m) => ({ value: m, label: MEAL_LABEL[m] }));

export default function FoodAdd() {
  const { pro } = usePro();
  const params = useLocalSearchParams<{ date?: string; meal?: Meal; food?: string; partial?: string }>();
  const date = params.date ?? localToday();
  const [meal, setMeal] = useState<Meal>(params.meal && MEALS.includes(params.meal) ? params.meal : mealForHour(new Date().getHours()));
  // A scanned food arrives as a param and goes straight to the portion step.
  const [picked, setPicked] = useState<Food | null>(() => { try { return params.food ? (JSON.parse(params.food) as Food) : null; } catch { return null; } });
  const [custom, setCustom] = useState(false);
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <T variant="title2" accessibilityRole="header" style={{ flex: 1 }}>{picked ? 'How much?' : custom ? 'Custom food' : 'Add food'}</T>
          <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
        </View>
        <Segmented options={MEAL_OPTIONS} value={meal} onChange={setMeal} />
        {picked ? (
          <PortionStep food={picked} date={date} meal={meal} partial={params.partial === '1'} onBack={() => setPicked(null)} />
        ) : custom ? (
          <CustomStep date={date} meal={meal} onBack={() => setCustom(false)} />
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button label="Scan barcode" kind="secondary" icon="barcode.viewfinder" style={{ flex: 1 }} onPress={() => router.replace({ pathname: '/food-scan', params: { date, meal } })} />
              <View style={{ flex: 1 }}>
                <Button label="Photo" kind="secondary" icon="camera" style={[{ flex: 1 }, pro ? null : { borderWidth: 1, borderColor: PRO.line }]}
                  accessibilityHint={pro ? undefined : 'Pro feature. Opens Camp Pro.'}
                  onPress={() => (pro ? router.replace({ pathname: '/food-photo', params: { date, meal } }) : openPaywall('food_photo'))} />
                {pro ? null : <View style={{ position: 'absolute', top: -7, right: -4 }} pointerEvents="none"><ProBadge /></View>}
              </View>
            </View>
            <SearchStep onPick={setPicked} onCustom={() => setCustom(true)} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SearchStep({ onPick, onCustom }: { onPick: (f: Food) => void; onCustom: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Food[] | null>(null);
  const [recent, setRecent] = useState<Food[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const seq = useRef(0);

  useEffect(() => { void getDb().then((db) => recentFoods(db, 15)).then(setRecent).catch(() => undefined); }, []);
  useEffect(() => {
    if (query.trim().length < 2) { setResults(null); setLoading(false); return; }
    const mine = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      void searchFoods(query).then((r) => {
        if (mine !== seq.current) return; // a newer search started — drop this one
        setResults(r.foods);
        setOffline(r.offline);
        setLoading(false);
      });
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const list = results ?? recent;
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.search}>
        <Icon name="magnifyingglass" size={16} color={color.textMuted} />
        <TextInput
          value={query} onChangeText={setQuery} placeholder="Search foods" placeholderTextColor={color.textFaint}
          autoFocus autoCorrect={false} returnKeyType="search" style={styles.searchInput} accessibilityLabel="Search foods"
        />
        {loading ? <ActivityIndicator color={color.textMuted} /> : null}
      </View>
      {offline && results ? <T variant="footnote" color={color.warning}>Offline — showing foods you’ve used before.</T> : null}
      <T variant="eyebrow" color={color.textMuted}>{results ? 'Results' : 'Recent'}</T>
      {list.length === 0 ? (
        <T variant="callout" color={color.textMuted}>
          {results ? 'Nothing found. Try fewer words, or add it as a custom food.' : 'Search for a food — the ones you log show up here next time.'}
        </T>
      ) : list.map((f) => (
        <Pressy key={f.key} onPress={() => { haptics.select(); onPick(f); }} style={styles.row} pressedStyle={{ backgroundColor: color.surfacePressed }}
          accessibilityLabel={`${f.name}${f.brand ? `, ${f.brand}` : ''}, ${f.per100.kcal} calories per 100 grams`}>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="subhead" numberOfLines={2}>{f.name}</T>
            <T variant="caption" color={color.textMuted} tabular>
              {f.brand ? `${f.brand} · ` : ''}{f.per100.kcal} kcal · P {f.per100.protein} · C {f.per100.carbs} · F {f.per100.fat} per 100 g
            </T>
          </View>
          <Icon name="chevron.right" size={14} color={color.textFaint} />
        </Pressy>
      ))}
      <Button label="Add a custom food" kind="secondary" size="md" icon="square.and.pencil" onPress={onCustom} />
      <T variant="caption" color={color.textFaint}>Food data: USDA FoodData Central.</T>
    </View>
  );
}

function NoteField({ note, setNote }: { note: string; setNote: (s: string) => void }) {
  return (
    <View style={{ gap: space.xs }}>
      <TextInput value={note} onChangeText={setNote} placeholder="Note (optional)" placeholderTextColor={color.textFaint}
        maxLength={300} style={styles.input} accessibilityLabel="Note" />
      {mentionsWeightCut(note) ? <T variant="footnote" color={color.warning} accessibilityLiveRegion="polite">{WEIGHT_CUT_MESSAGE}</T> : null}
    </View>
  );
}

function useLog(date: string, meal: Meal) {
  const { actions } = useApp();
  const [saving, setSaving] = useState(false);
  const log = async (e: Omit<FoodEntry, 'id' | 'date' | 'meal' | 'loggedAt'>, food?: Food) => {
    setSaving(true);
    const entry: FoodEntry = { ...e, id: newId(), date, meal, loggedAt: nowIso() };
    const ok = await safely('log that food', async () => { await actions.logFood(entry); return true; });
    if (!ok) { setSaving(false); return; }
    if (food) void getDb().then((db) => touchFood(db, food)).catch(() => undefined);
    track('food_logged', { source: e.source, meal });
    haptics.commit();
    router.back();
  };
  return { log, saving };
}

function PortionStep({ food, date, meal, partial = false, onBack }: { food: Food; date: string; meal: Meal; partial?: boolean; onBack: () => void }) {
  const [grams, setGrams] = useState(food.serving?.grams ?? 100);
  const [note, setNote] = useState('');
  const { log, saving } = useLog(date, meal);
  const macros = useMemo(() => portion(food.per100, grams), [food, grams]);
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: 2 }}>
        <T variant="headline">{food.name}</T>
        {food.brand ? <T variant="footnote" color={color.textMuted}>{food.brand}</T> : null}
        {partial ? <T variant="footnote" color={color.warning}>Some nutrients are missing for this product — they count as 0 until you edit them.</T> : null}
      </View>
      <View style={styles.chips}>
        <Chip label="100 g" selected={grams === 100} onPress={() => setGrams(100)} />
        {food.serving ? <Chip label={`${food.serving.label} (${food.serving.grams} g)`} selected={grams === food.serving.grams} onPress={() => setGrams(food.serving!.grams)} /> : null}
      </View>
      <Stepper label="grams" value={grams} step={10} min={5} max={2000} onChange={setGrams} />
      <Card style={styles.macros} >
        <Stat label="kcal" value={macros.kcal} />
        <Stat label="protein" value={macros.protein} />
        <Stat label="carbs" value={macros.carbs} />
        <Stat label="fat" value={macros.fat} />
      </Card>
      <NoteField note={note} setNote={setNote} />
      <Button label="Log it" icon="checkmark" loading={saving} onPress={() => log({
        name: food.brand ? `${food.name} (${food.brand})` : food.name, source: food.source, sourceId: food.sourceId, grams,
        kcal: macros.kcal, proteinG: macros.protein, carbsG: macros.carbs, fatG: macros.fat, ...(note.trim() ? { note: note.trim() } : {}),
      }, food)} />
      <Button label="Back to search" kind="ghost" size="md" onPress={onBack} />
    </View>
  );
}

const num = (s: string) => { const v = Number(s.replace(',', '.')); return Number.isFinite(v) && v >= 0 ? v : null; };

function CustomStep({ date, meal, onBack }: { date: string; meal: Meal; onBack: () => void }) {
  const [f, setF] = useState({ name: '', grams: '', kcal: '', protein: '', carbs: '', fat: '' });
  const [note, setNote] = useState('');
  const { log, saving } = useLog(date, meal);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const kcal = num(f.kcal);
  const valid = f.name.trim().length > 0 && kcal !== null && kcal <= 10000;
  const field = (k: keyof typeof f, label: string, unit: string) => (
    <View style={styles.field}>
      <T variant="subhead" style={{ flex: 1 }}>{label}</T>
      <TextInput value={f[k]} onChangeText={set(k)} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={color.textFaint}
        style={[styles.input, styles.numInput]} accessibilityLabel={`${label} in ${unit}`} />
      <T variant="footnote" color={color.textMuted} style={styles.unit}>{unit}</T>
    </View>
  );
  return (
    <View style={{ gap: space.md }}>
      <TextInput value={f.name} onChangeText={set('name')} placeholder="What was it?" placeholderTextColor={color.textFaint}
        maxLength={120} style={styles.input} accessibilityLabel="Food name" autoFocus />
      {field('kcal', 'Calories', 'kcal')}
      {field('protein', 'Protein', 'g')}
      {field('carbs', 'Carbs', 'g')}
      {field('fat', 'Fat', 'g')}
      {field('grams', 'Amount (optional)', 'g')}
      <NoteField note={note} setNote={setNote} />
      <Button label="Log it" icon="checkmark" disabled={!valid} loading={saving} onPress={() => log({
        name: f.name.trim(), source: 'custom', grams: num(f.grams) ?? 0, kcal: kcal ?? 0,
        proteinG: num(f.protein) ?? 0, carbsG: num(f.carbs) ?? 0, fatG: num(f.fat) ?? 0, ...(note.trim() ? { note: note.trim() } : {}),
      })} />
      <Button label="Back to search" kind="ghost" size="md" onPress={onBack} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <T variant="headline" tabular>{Math.round(value)}</T>
      <T variant="caption" color={color.textMuted}>{label}</T>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised },
  searchInput: { flex: 1, color: color.text, fontSize: 17, minHeight: 44 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  macros: { flexDirection: 'row', paddingVertical: space.md },
  input: { minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17 },
  field: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  numInput: { width: 110, textAlign: 'right' },
  unit: { width: 32 },
}));
