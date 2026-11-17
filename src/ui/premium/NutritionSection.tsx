// Nutrition — FormX's loop (D11/D12) in Camp's style: calorie ring + macro columns, goal, recent foods
// (one-tap re-log), meals, cardio (burn adds to the budget). The training-based range still explains the day.
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { track } from '../../analytics/track';
import { nowIso } from '../../db/driver';
import { addDays, say, weekdayOf, type DayLoad } from '../../engine';
import { localToday, newId } from '../../lib/ids';
import { fill, mealForHour, nutritionDay } from '../../nutrition/day';
import { CARDIO_LABEL, GOAL_LABEL, ringState } from '../../nutrition/goals';
import type { FoodEntry, Meal } from '../../nutrition/types';
import { usePro } from '../../purchases/ProProvider';
import { useApp } from '../../state/AppData';
import type { CardioEntry } from '../../db/repos';
import { Button } from '../Button';
import { Card, ProgressBar } from '../controls';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { longDate } from '../labels';
import { openPaywall } from '../Locked';
import { PRO, ProBadge } from '../pro';
import { Pressy } from '../Pressy';
import { safely } from '../safely';
import { T } from '../Text';
import { color, radius, space, themed } from '../theme';
import { sessionWord } from '../sportCopy';
import { Ring } from './Ring';

export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snacks' };
const LOAD_LABEL: Record<DayLoad, string> = { rest: 'Rest day', light: 'Light day', moderate: 'Training day', hard: 'Hard day' };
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
  const target = (macro: 'protein' | 'carbs' | 'fat') => {
    if (day.targets) return { value: macro === 'protein' ? day.targets.proteinG : macro === 'carbs' ? day.targets.carbsG : day.targets.fatG, range: null };
    const r = day.range?.[macro];
    return r ? { value: r.max, range: r } : null;
  };

  return (
    <View style={{ gap: space.lg }}>
      <View style={styles.nav}>
        <Pressy onPress={() => setDate(addDays(date, -1))} accessibilityLabel="Previous day" style={styles.navBtn}>
          <Icon name="chevron.left" size={18} color={color.textMuted} />
        </Pressy>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T variant="headline">{label}</T>
          <T variant="footnote" color={color.textMuted}>{LOAD_LABEL[day.load]}</T>
        </View>
        <Pressy onPress={() => setDate(addDays(date, 1))} disabled={date >= last} accessibilityLabel="Next day" style={[styles.navBtn, date >= last ? { opacity: 0.3 } : null]}>
          <Icon name="chevron.right" size={18} color={color.textMuted} />
        </Pressy>
      </View>

      <Card style={{ gap: space.lg }}>
        <View style={styles.ringRow}>
          <Ring fraction={ring.fraction} label={ring.label} sub={ring.sub} tint={day.goalMet ? color.success : color.accent}
            accessibilityLabel={`${n(day.totals.kcal)} calories eaten${day.budget !== null ? ` of ${n(day.budget)}` : ''}`} />
          <View style={{ flex: 1, gap: space.sm }}>
            <Stat label="Eaten" value={`${n(day.totals.kcal)}`} />
            {day.budget !== null ? <Stat label="Budget" value={`${n(day.budget)}`} /> : null}
            {day.burned > 0 ? <Stat label="Burned" value={`+${n(day.burned)}`} /> : null}
          </View>
        </View>
        <View style={styles.macros}>
          <MacroCol label="Protein" value={day.totals.protein} target={target('protein')} />
          <MacroCol label="Carbs" value={day.totals.carbs} target={target('carbs')} />
          <MacroCol label="Fat" value={day.totals.fat} target={target('fat')} />
        </View>
        {day.range ? <T variant="footnote" color={color.textMuted}>{say(day.range.why)}</T> : null}
        {day.cutLocked ? (
          <T variant="footnote" color={color.warning}>Fight in under 3 weeks: Cut stays at −300 a day. Talk to your coach about making weight.</T>
        ) : null}
        {!pro ? (
          <Pressy onPress={() => openPaywall('nutrition')} style={styles.upsell} accessibilityRole="button"
            accessibilityLabel="Pro: a daily budget sized to your training. See Pro">
            <ProBadge />
            <T variant="footnote" style={{ flex: 1 }}>Pro sizes a daily budget to your training — more fuel on hard {sessionWord(data.profile?.sport)} days.</T>
            <Icon name="chevron.right" size={12} color={PRO.text} weight="bold" />
          </Pressy>
        ) : !data.profile?.bodyweightKg ? (
          <View style={{ gap: space.sm }}>
            <T variant="footnote" color={color.textMuted}>Add your body weight in Settings to get a budget sized to your training.</T>
            <Button label="Add body weight" kind="secondary" size="md" onPress={() => router.push('/settings')} />
          </View>
        ) : null}
      </Card>

      <Pressy onPress={() => (pro ? router.push('/nutrition-goal') : openPaywall('nutrition'))} style={styles.goal} pressedStyle={{ backgroundColor: color.surfacePressed }}
        accessibilityLabel={goal ? `Goal: ${GOAL_LABEL[goal.goal].label}. Edit` : 'Set a nutrition goal'}>
        <Icon name="target" size={18} color={color.accent} />
        <View style={{ flex: 1 }}>
          <T variant="subhead" style={{ fontWeight: '600' }}>{goal ? `Goal: ${GOAL_LABEL[goal.goal].label}` : pro ? 'Set a goal' : 'Set a goal · Pro'}</T>
          <T variant="caption" color={color.textMuted}>
            {goal ? `${GOAL_LABEL[goal.goal].delta}${goal.targetWeightKg && goal.timelineWeeks ? ` · ${goal.targetWeightKg} kg in ${goal.timelineWeeks} weeks` : ''}` : 'Cut, build, maintain or recomp — or stay on training-based ranges.'}
          </T>
        </View>
        <Icon name="chevron.right" size={14} color={color.textFaint} />
      </Pressy>

      <Button label="Add food" icon="plus" onPress={() => add()} />

      {recent.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <T variant="eyebrow" color={color.textMuted}>Recent — tap to log again</T>
          <View style={styles.chips}>
            {recent.map((e) => (
              <Pressy key={e.id} onPress={() => relog(e)} style={styles.recent} pressedStyle={{ backgroundColor: color.surfacePressed }}
                accessibilityLabel={`Log ${e.name} again, ${n(e.kcal)} calories`}>
                <T variant="footnote" numberOfLines={1} style={{ fontWeight: '600', maxWidth: 160 }}>{e.name}</T>
                <T variant="caption" color={color.textMuted} tabular>{n(e.kcal)} kcal</T>
              </Pressy>
            ))}
          </View>
        </View>
      ) : null}

      {removed ? (
        <Card style={styles.undo}>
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
        </Card>
      ) : null}

      {day.meals.every((m) => m.entries.length === 0) ? (
        <T variant="footnote" color={color.textFaint}>Nothing logged yet. The meal is picked for you by time of day — you can change it when adding.</T>
      ) : null}
      {day.meals.filter((m) => m.entries.length > 0).map(({ meal, entries, totals }) => (
        <View key={meal} style={{ gap: space.sm }}>
          <View style={styles.mealHead}>
            <T variant="eyebrow" color={color.textMuted} accessibilityRole="header" style={{ flex: 1 }}>{MEAL_LABEL[meal]}</T>
            <T variant="footnote" color={color.textMuted} tabular>{n(totals.kcal)} kcal</T>
          </View>
          {entries.map((e) => (
            <Row key={e.id} title={e.name}
              detail={`${n(e.grams)} g · ${n(e.kcal)} kcal · P ${n(e.proteinG)} · C ${n(e.carbsG)} · F ${n(e.fatG)}${e.source === 'photo' ? ' · photo estimate' : ''}`}
              onRemove={async () => {
                const ok = await safely('remove that food', async () => { await actions.deleteFood(e.id); return true; });
                if (ok) { haptics.select(); setRemoved({ kind: 'food', id: e.id, name: e.name }); }
              }} />
          ))}
        </View>
      ))}

      <View style={{ gap: space.sm }}>
        <View style={styles.mealHead}>
          <T variant="eyebrow" color={color.textMuted} accessibilityRole="header" style={{ flex: 1 }}>Training & cardio</T>
          {day.burned > 0 ? <T variant="footnote" color={color.textMuted} tabular>+{n(day.burned)} kcal</T> : null}
          <Pressy onPress={() => router.push({ pathname: '/cardio-log', params: { date } })} accessibilityLabel="Log cardio" style={styles.addBtn}>
            <Icon name="plus" size={16} color={color.accent} />
          </Pressy>
        </View>
        {cardio.length === 0 ? <T variant="footnote" color={color.textFaint}>Boxing, pads, rolling, runs — logged training adds to today’s budget.</T> : null}
        {cardio.map((c) => (
          <Row key={c.id} title={c.type === 'other' ? (c.customName ?? 'Cardio') : CARDIO_LABEL[c.type]}
            detail={`${n(c.durationMin)} min · ${c.intensity} · ${n(c.kcal)} kcal${c.manual ? '' : ' (estimate)'}`}
            onRemove={async () => {
              const ok = await safely('remove that cardio', async () => { await actions.deleteCardio(c.id); return true; });
              if (ok) { haptics.select(); setRemoved({ kind: 'cardio', id: c.id, cardio: c, name: c.type === 'other' ? (c.customName ?? 'Cardio') : CARDIO_LABEL[c.type] }); }
            }} />
        ))}
      </View>

      <T variant="caption" color={color.textFaint} center>General fitness guidance, not medical advice.</T>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <T variant="caption" color={color.textMuted}>{label}</T>
      <T variant="headline" tabular>{value} <T variant="caption" color={color.textMuted}>kcal</T></T>
    </View>
  );
}

function MacroCol({ label, value, target }: { label: string; value: number; target: { value: number; range: { min: number; max: number } | null } | null }) {
  return (
    <View style={{ flex: 1, gap: 4 }} accessible
      accessibilityLabel={`${label} ${n(value)} grams${target ? (target.range ? `, range ${target.range.min} to ${target.range.max}` : `, target ${target.value}`) : ''}`}>
      <T variant="caption" color={color.textMuted}>{label}</T>
      <T variant="headline" tabular>{n(value)}<T variant="caption" color={color.textMuted}> g</T></T>
      {target ? <ProgressBar progress={fill(value, { min: 0, max: target.value })} /> : null}
      {target ? (
        <T variant="caption" color={color.textFaint} tabular>{target.range ? `${target.range.min}–${target.range.max}` : `of ${target.value}`}</T>
      ) : null}
    </View>
  );
}

function Row({ title, detail, onRemove }: { title: string; detail: string; onRemove: () => void }) {
  return (
    <View style={styles.entry}>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="subhead" numberOfLines={2}>{title}</T>
        <T variant="caption" color={color.textMuted} tabular>{detail}</T>
      </View>
      <Pressy onPress={onRemove} accessibilityLabel={`Remove ${title}`} style={styles.trash}>
        <Icon name="trash" size={16} color={color.textFaint} />
      </Pressy>
    </View>
  );
}

const styles = themed(() => ({
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  macros: { flexDirection: 'row', gap: space.md },
  goal: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  recent: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, minHeight: 44 },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  addBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.md, paddingVertical: space.xs, borderRadius: radius.md, backgroundColor: color.surface },
  trash: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  upsell: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: PRO.glow, borderWidth: 1, borderColor: PRO.line, minHeight: 48 },
}));
