// Fuel — FormX's loop (D11/D12) in Camp's style: day switcher with the day's training load, a hero ring with the
// day's numbers and coloured macros, quick add (search / barcode / photo), recent one-tap re-logs, all four meals as
// cards (+ logs straight into one), training & cardio, goal. Free users see Pro's real budget for the day, blurred.
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { SFSymbol } from 'expo-symbols';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { track } from '../../analytics/track';
import { nowIso } from '../../db/driver';
import { addDays, say, weekdayOf, type DayLoad } from '../../engine';
import { localToday, newId } from '../../lib/ids';
import { fill, fromKg, mealForHour, nutritionDay } from '../../nutrition/day';
import { CARDIO_LABEL, fuelStatus, GOAL_LABEL, ringState } from '../../nutrition/goals';
import type { FoodEntry, Meal } from '../../nutrition/types';
import { usePro } from '../../purchases/ProProvider';
import { useApp } from '../../state/AppData';
import type { CardioEntry } from '../../db/repos';
import { Button } from '../Button';
import { ProgressBar } from '../controls';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { longDate } from '../labels';
import { openPaywall } from '../Locked';
import { PRO, ProBadge, ProSurface } from '../pro';
import { Pressy } from '../Pressy';
import { safely } from '../safely';
import { T } from '../Text';
import { color, GUTTER, intensityColor, radius, space, themed } from '../theme';
import { sessionWord } from '../sportCopy';
import { useSport } from '../useSport';
import { Ring } from './Ring';

export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snacks' };
const MEAL_ICON: Record<Meal, SFSymbol> = { breakfast: 'sunrise.fill', lunch: 'sun.max.fill', dinner: 'moon.stars.fill', snack: 'carrot.fill' };
const LOAD_LABEL: Record<DayLoad, string> = { rest: 'Rest day', light: 'Light day', moderate: 'Training day', hard: 'Hard day' };
// Read at render so they follow the palette.
const LOAD_COLOR = (): Record<DayLoad, string> => ({ rest: color.textFaint, light: intensityColor.technical, moderate: intensityColor.moderate, hard: color.danger });
const MACRO_COLOR = () => ({ protein: color.chartLine2, carbs: color.warning, fat: color.success });
const TONE = () => ({ accent: color.accent, warning: color.warning, danger: color.danger });
const n = (v: number) => Math.round(v).toLocaleString();

/** D15: logging is free for everyone; the training-sized budget, ranges, goal and photo estimate are Pro. */
export function NutritionSection() {
  return <Nutrition />;
}

/** Most-logged foods in the last 30 days — one tap logs the same portion again. */
function recentMeals(food: readonly FoodEntry[], today: string): FoodEntry[] {
  const since = addDays(today, -30);
  const byName = new Map<string, { e: FoodEntry; count: number }>();
  for (const e of food) {
    if (e.date < since) continue;
    const k = e.name.toLowerCase();
    const cur = byName.get(k);
    byName.set(k, { e: cur && cur.e.loggedAt > e.loggedAt ? cur.e : e, count: (cur?.count ?? 0) + 1 });
  }
  return [...byName.values()].sort((a, b) => b.count - a.count || (a.e.loggedAt < b.e.loggedAt ? 1 : -1)).slice(0, 8).map((x) => x.e);
}

function Nutrition() {
  const { data, actions } = useApp();
  const sw = useSport();
  const today = localToday();
  const [date, setDate] = useState(today);
  const [removed, setRemoved] = useState<{ kind: 'food' | 'cardio'; id: string; name: string; cardio?: CardioEntry } | null>(null);
  const { pro } = usePro();
  const full = useMemo(() => nutritionDay(data, date, today), [data, date, today]);
  // Free: totals only — no budget, ranges, targets or goal.
  const day = pro ? full : { ...full, range: null, budget: null, targets: null, goalMet: false, cutLocked: false };
  const recent = useMemo(() => recentMeals(data.food, today), [data.food, today]);
  const cardio = data.cardio.filter((c) => c.date === date);
  const goal = data.nutritionGoal;
  useEffect(() => { track('nutrition_viewed', { hasRange: !!day.range, hasGoal: !!goal }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), 5000);
    return () => clearTimeout(t);
  }, [removed]);

  // Logging runs up to tomorrow (plan meals ahead); history goes back as far as you like.
  const last = addDays(today, 1);
  const label = date === today ? 'Today' : date === last ? 'Tomorrow' : date === addDays(today, -1) ? 'Yesterday' : longDate(date, weekdayOf(date));
  const add = (meal?: Meal) => router.push({ pathname: '/food-add', params: { date, ...(meal ? { meal } : {}) } });
  const relog = async (e: FoodEntry) => {
    const meal = date === today ? mealForHour(new Date().getHours()) : e.meal;
    const ok = await safely('log that food', async () => {
      await actions.logFood({ ...e, id: newId(), date, meal, loggedAt: nowIso() });
      return true;
    });
    if (ok) { haptics.commit(); track('food_logged', { source: 'recent', meal }); }
  };
  const ring = day.budget !== null ? ringState(day.totals.kcal, day.budget) : ringState(day.totals.kcal, 0);
  const status = fuelStatus(day.totals.kcal, day.budget);
  const ringLabel = ring.label.startsWith('+') ? `+${n(Number(ring.label.slice(1)))}` : n(Number(ring.label));
  const target = (macro: 'protein' | 'carbs' | 'fat') => {
    if (day.targets) return { value: macro === 'protein' ? day.targets.proteinG : macro === 'carbs' ? day.targets.carbsG : day.targets.fatG, range: null };
    const r = day.range?.[macro];
    return r ? { value: r.max, range: r } : null;
  };
  const photo = () => (pro ? router.push({ pathname: '/food-photo', params: { date } }) : openPaywall('food_photo'));
  const removeFood = async (e: FoodEntry) => {
    const ok = await safely('remove that food', async () => { await actions.deleteFood(e.id); return true; });
    if (ok) { haptics.select(); setRemoved({ kind: 'food', id: e.id, name: e.name }); }
  };
  const cardioName = (c: CardioEntry) => (c.type === 'other' ? (c.customName ?? 'Cardio') : CARDIO_LABEL[c.type]);
  const word = sessionWord(data.profile?.sport);
  const load = LOAD_COLOR()[day.load];
  const macro = MACRO_COLOR();

  return (
    <View style={{ gap: space.lg }}>
      {/* Day switcher: date in the middle, the day's training load as a coloured chip. */}
      <View style={styles.nav}>
        <Pressy onPress={() => setDate(addDays(date, -1))} accessibilityLabel="Previous day" style={styles.navBtn}>
          <Icon name="chevron.left" size={15} color={color.text} weight="bold" />
        </Pressy>
        <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <T variant="headline">{label}</T>
          <View style={[styles.loadChip, { borderColor: load }]}>
            <View style={[styles.loadDot, { backgroundColor: load }]} />
            <T variant="caption" color={color.textMuted} style={{ fontWeight: '600' }}>{LOAD_LABEL[day.load]}</T>
          </View>
        </View>
        <Pressy onPress={() => setDate(addDays(date, 1))} disabled={date >= last} accessibilityLabel="Next day" style={[styles.navBtn, date >= last ? { opacity: 0.3 } : null]}>
          <Icon name="chevron.right" size={15} color={color.text} weight="bold" />
        </Pressy>
      </View>

      {/* Hero (FormX's budget card): ring left, macros stacked right, status pill and a footer line. */}
      <View style={styles.hero}>
        <View style={styles.heroHead}>
          <T variant="eyebrow" color={color.textMuted}>{day.budget !== null ? 'Daily budget' : 'Eaten today'}</T>
          {pro ? (
            <Pressy onPress={() => router.push('/nutrition-goal')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Edit target">
              <T variant="footnote" color={color.accent} style={{ fontWeight: '600' }}>Edit target</T>
            </Pressy>
          ) : null}
        </View>
        <View style={styles.ringRow}>
          <Ring fraction={ring.fraction} label={ringLabel} sub={ring.sub === 'over' ? 'over budget' : ring.sub} size={160} stroke={12}
            tint={TONE()[status.tone]}
            accessibilityLabel={`${n(day.totals.kcal)} calories eaten${day.budget !== null ? ` of ${n(day.budget)}` : ''}`} />
          <View style={styles.ringMacros}>
            <MacroCol label="Protein" tint={macro.protein} value={day.totals.protein} target={target('protein')} />
            <MacroCol label="Carbs" tint={macro.carbs} value={day.totals.carbs} target={target('carbs')} />
            <MacroCol label="Fat" tint={macro.fat} value={day.totals.fat} target={target('fat')} />
          </View>
        </View>
        <View style={styles.footer}>
          <T variant="footnote" color={color.textMuted} tabular style={{ flex: 1 }}
            accessibilityLabel={day.budget !== null ? `Budget ${n(day.budget)} calories, ${n(day.totals.kcal)} eaten` : `${n(day.totals.kcal)} calories eaten`}>
            {day.budget !== null ? `${n(day.totals.kcal)} / ${n(day.budget)} kcal consumed` : `${n(day.totals.kcal)} kcal eaten`}
            {day.burned > 0 ? `  ·  +${n(day.burned)} from training` : ''}
          </T>
          {status.label ? (
            <View style={[styles.statusPill, { backgroundColor: `${TONE()[status.tone]}26` }]}>
              <T variant="caption" color={TONE()[status.tone]} style={{ fontWeight: '700' }}>{status.label}</T>
            </View>
          ) : null}
        </View>
        {status.nailed ? (
          <View style={styles.nailed} accessibilityLiveRegion="polite">
            <Icon name="checkmark.circle.fill" size={14} color={color.success} />
            <T variant="footnote" color={color.success} style={{ fontWeight: '600' }}>You’ve nailed today’s target</T>
          </View>
        ) : null}
        {day.range ? (
          <View style={styles.why}>
            <Icon name="info.circle" size={14} color={color.textMuted} />
            <T variant="footnote" color={color.textMuted} style={{ flex: 1 }}>{say(day.range.why)}</T>
          </View>
        ) : null}
        {day.cutLocked ? (
          <T variant="footnote" color={color.warning}>{sw.t('{Event} in under 3 weeks: Cut stays at −300 a day. Talk to your coach before cutting weight.')}</T>
        ) : null}
        {pro && !data.profile?.bodyweightKg ? (
          <View style={{ gap: space.sm }}>
            <T variant="footnote" color={color.textMuted}>Add your body weight in Settings to get a budget sized to your training.</T>
            <Button label="Add body weight" kind="secondary" size="md" onPress={() => router.push('/settings')} />
          </View>
        ) : null}
      </View>

      {/* Free: what Pro would set for THIS day — the real number, blurred, one tap to see Pro. */}
      {!pro ? <BudgetTeaser budget={full.budget} load={day.load} word={word} /> : null}

      {/* Add: search, barcode, photo. */}
      <View style={styles.addRow}>
        <Button label="Add food" icon="plus" onPress={() => add()} style={{ flex: 1 }} />
        <Pressy onPress={() => router.push({ pathname: '/food-scan', params: { date } })} style={styles.square} accessibilityRole="button" accessibilityLabel="Scan a barcode">
          <Icon name="barcode.viewfinder" size={22} color={color.text} />
        </Pressy>
        <View>
          <Pressy onPress={photo} style={[styles.square, pro ? null : styles.squarePro]} accessibilityRole="button"
            accessibilityLabel="Photo estimate" accessibilityHint={pro ? undefined : 'Pro feature. Opens Camp Pro.'}>
            <Icon name="camera.fill" size={20} color={color.text} />
          </Pressy>
          {pro ? null : <View style={styles.squareBadge} pointerEvents="none"><ProBadge /></View>}
        </View>
      </View>

      {recent.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <T variant="eyebrow" color={color.textMuted}>Recent — tap to log again</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentList} style={styles.bleed}>
            {recent.map((e) => (
              <Pressy key={e.id} onPress={() => { void relog(e); }} style={styles.recent} pressedStyle={{ backgroundColor: color.surfacePressed }}
                accessibilityLabel={`Log ${e.name} again, ${n(e.kcal)} calories`}>
                <View style={styles.recentPlus}><Icon name="plus" size={11} color={color.accent} weight="bold" /></View>
                <View>
                  <T variant="footnote" numberOfLines={1} style={{ fontWeight: '600', maxWidth: 150 }}>{e.name}</T>
                  <T variant="caption" color={color.textMuted} tabular>{n(e.kcal)} kcal</T>
                </View>
              </Pressy>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {removed ? (
        <View style={styles.undo}>
          <Icon name="trash" size={14} color={color.textMuted} />
          <T variant="footnote" style={{ flex: 1 }} accessibilityLiveRegion="polite">Removed {removed.name}</T>
          <Button label="Undo" kind="secondary" size="md" onPress={() => {
            const r = removed;
            setRemoved(null);
            void safely('undo', async () => {
              if (r.kind === 'food') await actions.restoreFood(r.id);
              else if (r.cardio) await actions.logCardio(r.cardio);
              return true;
            });
          }} />
        </View>
      ) : null}

      {/* Meals: all four, always — + logs straight into one. */}
      <View style={{ gap: space.md }}>
        {day.meals.map(({ meal, entries, totals }) => (
          <View key={meal} style={styles.card}>
            <View style={styles.cardHead}>
              <View style={styles.tile}><Icon name={MEAL_ICON[meal]} size={15} color={color.accent} /></View>
              <T variant="headline" accessibilityRole="header" style={{ flex: 1 }}>{MEAL_LABEL[meal]}</T>
              {entries.length ? <T variant="footnote" color={color.textMuted} tabular>{n(totals.kcal)} kcal</T> : null}
              <Pressy onPress={() => add(meal)} accessibilityLabel={`Add to ${MEAL_LABEL[meal]}`} style={styles.plus}>
                <Icon name="plus" size={15} color={color.accent} weight="bold" />
              </Pressy>
            </View>
            {entries.length === 0 ? (
              <T variant="footnote" color={color.textFaint} style={styles.empty}>Nothing yet</T>
            ) : entries.map((e) => (
              <EntryRow key={e.id} title={e.name} badge={e.source === 'photo' ? 'PHOTO' : undefined}
                detail={`${n(e.grams)} g · P ${n(e.proteinG)} · C ${n(e.carbsG)} · F ${n(e.fatG)}`} kcal={e.kcal}
                onRemove={() => { void removeFood(e); }} />
            ))}
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View style={styles.tile}><Icon name={sw.sport.icon} size={15} color={color.accent} /></View>
          <T variant="headline" accessibilityRole="header" style={{ flex: 1 }}>Training & cardio</T>
          {day.burned > 0 ? <T variant="footnote" color={color.textMuted} tabular>+{n(day.burned)} kcal</T> : null}
          <Pressy onPress={() => router.push({ pathname: '/cardio-log', params: { date } })} accessibilityLabel="Log cardio" style={styles.plus}>
            <Icon name="plus" size={15} color={color.accent} weight="bold" />
          </Pressy>
        </View>
        {cardio.length === 0 ? <T variant="footnote" color={color.textFaint} style={styles.empty}>{sw.t('{Session}, runs, rides — logged training adds to today’s budget.')}</T> : null}
        {cardio.map((c) => (
          <EntryRow key={c.id} title={cardioName(c)} detail={`${n(c.durationMin)} min · ${c.intensity}${c.manual ? '' : ' · estimate'}`} kcal={c.kcal} plus
            onRemove={() => {
              void safely('remove that cardio', async () => { await actions.deleteCardio(c.id); return true; }).then((ok) => {
                if (ok) { haptics.select(); setRemoved({ kind: 'cardio', id: c.id, cardio: c, name: cardioName(c) }); }
              });
            }} />
        ))}
      </View>

      {/* Goal: Pro sets it; free sees what it does. */}
      <Pressy onPress={() => (pro ? router.push('/nutrition-goal') : openPaywall('nutrition'))} style={[styles.goal, pro ? null : styles.goalPro]}
        pressedStyle={{ opacity: 0.85 }} accessibilityRole="button" accessibilityLabel={goal ? `Goal: ${GOAL_LABEL[goal.goal].label}. Edit` : 'Set a nutrition goal'}>
        <View style={[styles.tile, pro ? null : { backgroundColor: PRO.glow }]}><Icon name="target" size={15} color={pro ? color.accent : PRO.text} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="subhead" style={{ fontWeight: '600' }}>{goal ? `Goal: ${GOAL_LABEL[goal.goal].label}` : 'Set a goal'}</T>
          <T variant="caption" color={color.textMuted}>
            {goal ? `${GOAL_LABEL[goal.goal].delta}${goal.targetWeightKg && goal.timelineWeeks ? ` · ${fromKg(goal.targetWeightKg, data.profile?.units ?? 'kg')} ${data.profile?.units ?? 'kg'} in ${goal.timelineWeeks} weeks` : ''}` : 'Cut, build, maintain or recomp — or stay on training-based ranges.'}
          </T>
        </View>
        {pro ? <Icon name="chevron.right" size={13} color={color.textFaint} weight="bold" /> : <ProBadge />}
      </Pressy>

      <T variant="caption" color={color.textFaint} center>General fitness guidance, not medical advice.</T>
    </View>
  );
}

/** Free users: Pro's budget for this exact day, blurred, with what it would do. Honest: the number is real. */
function BudgetTeaser({ budget, load, word }: { budget: number | null; load: DayLoad; word: string }) {
  const what = load === 'hard' ? `a hard ${word} day` : load === 'moderate' ? 'a training day' : load === 'light' ? 'a light day' : 'a rest day';
  return (
    <Pressy onPress={() => openPaywall('nutrition')} accessibilityRole="button" scaleTo={0.98}
      accessibilityLabel="Pro: a daily budget sized to your training. See Pro">
      <ProSurface style={styles.teaser}>
        <View style={{ flex: 1, gap: space.xs }}>
          <ProBadge />
          <T variant="headline">Your budget for {what}</T>
          <T variant="footnote" color={color.textMuted}>Pro sizes calories and macros to each day’s training — more fuel on hard {word} days, less on rest days.</T>
        </View>
        {budget !== null ? (
          <View style={styles.blurWrap} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <T variant="title2" tabular>{n(budget)}</T>
            <T variant="caption" color={color.textMuted}>kcal</T>
            <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, styles.center]}><Icon name="lock.fill" size={16} color={PRO.text} /></View>
          </View>
        ) : null}
      </ProSurface>
    </Pressy>
  );
}

function MacroCol({ label, tint, value, target }: {
  label: string; tint: string; value: number; target: { value: number; range: { min: number; max: number } | null } | null;
}) {
  return (
    <View style={{ gap: 4 }} accessible
      accessibilityLabel={`${label} ${n(value)} grams${target ? (target.range ? `, range ${target.range.min} to ${target.range.max}` : `, target ${target.value}`) : ''}`}>
      <T variant="headline" tabular color={tint} style={styles.macroValue}>{n(value)}<T variant="caption" color={color.textFaint}>g</T></T>
      <ProgressBar progress={target ? fill(value, { min: 0, max: target.value }) : 0} tint={tint} />
      <T variant="caption" color={color.textFaint} style={styles.macroLabel}>
        {label}{target ? <T variant="caption" color={color.textFaint} style={{ fontWeight: '400', textTransform: 'none' }}> / {target.range ? `${target.range.min}–${target.range.max}` : target.value}g</T> : null}
      </T>
    </View>
  );
}

function EntryRow({ title, detail, kcal, badge, plus, onRemove }: {
  title: string; detail: string; kcal: number; badge?: string; plus?: boolean; onRemove: () => void;
}) {
  return (
    <View style={styles.entry}>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.inline}>
          <T variant="subhead" numberOfLines={1} style={{ flexShrink: 1 }}>{title}</T>
          {badge ? <View style={styles.tag}><T variant="caption" color={color.textMuted} style={styles.tagText}>{badge}</T></View> : null}
        </View>
        <T variant="caption" color={color.textMuted} tabular>{detail}</T>
      </View>
      <T variant="callout" tabular style={{ fontWeight: '600' }}>{plus ? '+' : ''}{n(kcal)}</T>
      <Pressy onPress={onRemove} accessibilityLabel={`Remove ${title}`} style={styles.remove}>
        <Icon name="minus.circle" size={18} color={color.textFaint} />
      </Pressy>
    </View>
  );
}

const TILE = 30;
const styles = themed(() => ({
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  navBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  loadChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1 },
  loadDot: { width: 7, height: 7, borderRadius: 4 },
  hero: { gap: space.lg, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface },
  heroHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  ringMacros: { flex: 1, gap: space.md },
  macroValue: { fontWeight: '800', letterSpacing: -0.5 },
  macroLabel: { fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
  statusPill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  nailed: { flexDirection: 'row', alignItems: 'center', gap: space.xs, padding: space.sm, borderRadius: radius.md, backgroundColor: `${color.success}1F` },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  why: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  teaser: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  blurWrap: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, overflow: 'hidden', minWidth: 88 },
  center: { alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', gap: space.sm, alignItems: 'stretch' },
  square: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: color.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  squarePro: { borderWidth: 1, borderColor: PRO.line },
  squareBadge: { position: 'absolute', top: -7, right: -6 },
  bleed: { marginHorizontal: -GUTTER },
  recentList: { gap: space.sm, paddingHorizontal: GUTTER },
  recent: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.sm, paddingRight: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: color.surface, minHeight: 44 },
  recentPlus: { width: 22, height: 22, borderRadius: 11, backgroundColor: color.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.md, paddingVertical: space.xs, paddingRight: space.xs, borderRadius: radius.md, backgroundColor: color.surfaceRaised },
  card: { borderRadius: radius.lg, backgroundColor: color.surface, paddingHorizontal: space.lg, paddingVertical: space.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  tile: { width: TILE, height: TILE, borderRadius: 8, backgroundColor: color.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 36, height: 36, borderRadius: 18, backgroundColor: color.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  empty: { paddingLeft: TILE + space.sm, paddingBottom: space.sm },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: TILE + space.sm, minHeight: 52, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
  tag: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, backgroundColor: color.surfaceRaised },
  tagText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  remove: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  goal: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: color.surface },
  goalPro: { borderWidth: 1, borderColor: PRO.line, backgroundColor: PRO.glow },
}));
