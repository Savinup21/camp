// Fuel — FormX's fuel tab on Camp's offline storage (2026-12-23): today's budget ring with coloured macros (Pro
// sizes it to training), a resume banner for an unfinished plate, the log buttons (photo/description estimate,
// search, barcode), weekly calories, today's training & cardio, and every meal by day — open, edit (today on),
// log again or remove (with undo). Free users see Pro's real budget for today, blurred.
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { SFSymbol } from 'expo-symbols';
import { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { track } from '../../analytics/track';
import { nowIso } from '../../db/driver';
import { say, startOfWeek, weekdayOf, type DayLoad } from '../../engine';
import { localToday, newId } from '../../lib/ids';
import { fill, fromKg, mealForHour, nutritionDay } from '../../nutrition/day';
import { CARDIO_LABEL, fuelStatus, GOAL_LABEL, ringState } from '../../nutrition/goals';
import { dayTitle, groupMeals, historyByDay, itemsFromEntries, plateTotals, relogEntries, weekBars, type MealGroup } from '../../nutrition/plate';
import type { Meal } from '../../nutrition/types';
import { usePro } from '../../purchases/ProProvider';
import { useApp } from '../../state/AppData';
import { hasResumableDraft, usePlateDraft } from '../../state/PlateDraft';
import type { CardioEntry } from '../../db/repos';
import { Button } from '../Button';
import { ProgressBar } from '../controls';
import { MealDetailSheet } from '../fuel/MealDetailSheet';
import { WeeklyTrends } from '../fuel/WeeklyTrends';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { longDate } from '../labels';
import { openPaywall } from '../Locked';
import { PRO, ProBadge, ProSurface } from '../pro';
import { Pressy } from '../Pressy';
import { safely } from '../safely';
import { T } from '../Text';
import { color, intensityColor, radius, space, themed } from '../theme';
import { sessionWord } from '../sportCopy';
import { useSport } from '../useSport';
import { Ring } from './Ring';

/** How far back the meal history goes (FormX: 60 days). */
const HISTORY_DAYS = 60;
export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snacks' };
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

function Nutrition() {
  const { data, actions } = useApp();
  const sw = useSport();
  const plate = usePlateDraft();
  const today = localToday();
  const [removed, setRemoved] = useState<{ ids: string[]; name: string; cardio?: CardioEntry } | null>(null);
  const [open, setOpen] = useState<MealGroup | null>(null);
  const [days, setDays] = useState(7);
  const { pro } = usePro();
  const full = useMemo(() => nutritionDay(data, today, today), [data, today]);
  // Free: totals only — no budget, ranges, targets or goal.
  const day = pro ? full : { ...full, range: null, budget: null, targets: null, goalMet: false, cutLocked: false };
  const meals = useMemo(() => groupMeals(data.food), [data.food]);
  const sections = useMemo(() => historyByDay(meals, today, HISTORY_DAYS), [meals, today]);
  const bars = useMemo(() => weekBars(data.food, startOfWeek(today), today, (d) => (pro ? nutritionDay(data, d, today).budget : null)), [data, today, pro]);
  const cardio = data.cardio.filter((c) => c.date === today);
  const goal = data.nutritionGoal;
  useEffect(() => { track('nutrition_viewed', { hasRange: !!day.range, hasGoal: !!goal }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!removed) return;
    const t = setTimeout(() => setRemoved(null), 5000);
    return () => clearTimeout(t);
  }, [removed]);

  const title = (d: string) => dayTitle(d, today, (x) => longDate(x, weekdayOf(x)));
  const add = (date = today) => router.push({ pathname: '/food-add', params: { date } });
  const photo = () => (pro ? router.push({ pathname: '/food-photo', params: { date: today } }) : openPaywall('food_photo'));
  const relog = (m: MealGroup) => Alert.alert('Log this meal again?', `${m.name} — ${n(m.totals.kcal)} kcal will be added to today.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log again', onPress: () => {
      const meal = mealForHour(new Date().getHours());
      void safely('log that meal', async () => {
        await actions.logFoods(relogEntries(m, { date: today, meal, loggedAt: nowIso(), id: () => newId(), plateId: newId() }));
        return true;
      }).then((ok) => { if (ok) { haptics.commit(); track('food_logged', { source: 'relog', meal, items: m.entries.length }); } });
    } },
  ]);
  const edit = (m: MealGroup) => {
    plate.seed(itemsFromEntries(m.entries, () => newId()), {
      origin: 'edit', name: m.entries.find((e) => e.plateName)?.plateName ?? (m.entries.length > 1 ? m.name : ''),
      meal: m.meal, date: m.date, edit: { ids: m.entries.map((e) => e.id), loggedAt: m.loggedAt },
    });
    router.push('/plate');
  };
  const remove = async (m: MealGroup) => {
    const ids = m.entries.map((e) => e.id);
    const ok = await safely('remove that meal', async () => { await actions.deleteFoods(ids); return true; });
    if (ok) { haptics.select(); setRemoved({ ids, name: m.name }); }
  };
  const ring = day.budget !== null ? ringState(day.totals.kcal, day.budget) : ringState(day.totals.kcal, 0);
  const status = fuelStatus(day.totals.kcal, day.budget);
  const ringLabel = ring.label.startsWith('+') ? `+${n(Number(ring.label.slice(1)))}` : n(Number(ring.label));
  const target = (macro: 'protein' | 'carbs' | 'fat') => {
    if (day.targets) return { value: macro === 'protein' ? day.targets.proteinG : macro === 'carbs' ? day.targets.carbsG : day.targets.fatG, range: null };
    const r = day.range?.[macro];
    return r ? { value: r.max, range: r } : null;
  };
  const cardioName = (c: CardioEntry) => (c.type === 'other' ? (c.customName ?? 'Cardio') : CARDIO_LABEL[c.type]);
  const word = sessionWord(data.profile?.sport);
  const load = LOAD_COLOR()[day.load];
  const macro = MACRO_COLOR();
  const shown = sections.slice(0, days);
  const logged = full.meals.reduce((k, m) => k + m.entries.length, 0);
  const draftKcal = plateTotals(plate.draft.items).kcal;

  return (
    <View style={{ gap: space.lg }}>
      {/* Budget (FormX's budget card): today's ring, macros, status. The load chip is Camp's: today's training. */}
      <View style={styles.hero}>
        <View style={styles.heroHead}>
          <View style={{ gap: 4 }}>
            <T variant="eyebrow" color={color.textMuted}>{day.budget !== null ? 'Daily budget' : 'Eaten today'}</T>
            <View style={[styles.loadChip, { borderColor: load }]}>
              <View style={[styles.loadDot, { backgroundColor: load }]} />
              <T variant="caption" color={color.textMuted} style={{ fontWeight: '600' }}>{LOAD_LABEL[day.load]}{logged ? ` · ${logged} logged` : ''}</T>
            </View>
          </View>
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
            <T variant="footnote" color={color.textMuted}>Add your body weight to get a budget sized to your training.</T>
            <Button label="Set your goal" kind="secondary" size="md" onPress={() => router.push('/nutrition-goal')} />
          </View>
        ) : null}
      </View>

      {/* Free: what Pro would set for today — the real number, blurred, one tap to see Pro. */}
      {!pro ? <BudgetTeaser budget={full.budget} load={day.load} word={word} /> : null}

      {/* Unfinished plate (FormX's draft banner). */}
      {hasResumableDraft(plate.draft) ? (
        <Pressy onPress={() => router.push('/plate')} style={styles.draft} pressedStyle={{ opacity: 0.85 }} accessibilityRole="button"
          accessibilityLabel={plate.draft.status === 'analyzing' ? 'Plate being estimated. Open it' : `Resume your plate, ${plate.draft.items.length} items, ${n(draftKcal)} calories`}>
          <View style={styles.draftDot} />
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="subhead" style={{ fontWeight: '600' }}>{plate.draft.edit ? 'Unsaved meal edit' : 'Draft plate'}</T>
            <T variant="caption" color={color.textMuted} tabular>
              {plate.draft.status === 'analyzing' ? 'Estimating…' : plate.draft.status === 'error' ? 'Estimate failed · tap to retry' : `${plate.draft.items.length} item${plate.draft.items.length === 1 ? '' : 's'} · ${n(draftKcal)} kcal · tap to resume`}
            </T>
          </View>
          <Icon name="arrow.right" size={15} color={color.accent} weight="bold" />
        </Pressy>
      ) : null}

      {/* Log (FormX's CTA stack). Photo estimate is Pro; search, custom and barcode are free. */}
      <View style={{ gap: space.sm }}>
        <Cta icon="camera.viewfinder" title="Snap or describe a meal" sub={pro ? 'Photo or words · every item estimated, you check it' : 'Pro · photo or words, every item estimated'}
          pro={!pro} onPress={photo} label={pro ? 'Snap or describe a meal' : 'Snap or describe a meal. Pro feature, opens Camp Pro'} />
        <Cta icon="magnifyingglass" title="Search or add food" sub="Food search, or enter your own numbers" onPress={() => add()} label="Search or add food" />
        <Cta icon="barcode.viewfinder" title="Scan a barcode" sub="Packaged food, exact grams" onPress={() => router.push({ pathname: '/food-scan', params: { date: today } })} label="Scan a barcode" />
      </View>

      <WeeklyTrends bars={bars} today={today} />

      {removed ? (
        <View style={styles.undo}>
          <Icon name="trash" size={14} color={color.textMuted} />
          <T variant="footnote" style={{ flex: 1 }} numberOfLines={1} accessibilityLiveRegion="polite">Removed {removed.name}</T>
          <Button label="Undo" kind="secondary" size="md" onPress={() => {
            const r = removed;
            setRemoved(null);
            void safely('undo', async () => {
              if (r.cardio) await actions.logCardio(r.cardio);
              else await actions.restoreFoods(r.ids);
              return true;
            });
          }} />
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View style={styles.tile}><Icon name={sw.sport.icon} size={15} color={color.accent} /></View>
          <T variant="headline" accessibilityRole="header" style={{ flex: 1 }}>Today’s training & cardio</T>
          {day.burned > 0 ? <T variant="footnote" color={color.textMuted} tabular>+{n(day.burned)} kcal</T> : null}
          <Pressy onPress={() => router.push({ pathname: '/cardio-log', params: { date: today } })} accessibilityLabel="Log cardio" style={styles.plus}>
            <Icon name="plus" size={15} color={color.accent} weight="bold" />
          </Pressy>
        </View>
        {cardio.length === 0 ? <T variant="footnote" color={color.textFaint} style={styles.empty}>{sw.t('{Session}, runs, rides — logged training adds to today’s budget.')}</T> : null}
        {cardio.map((c) => (
          <EntryRow key={c.id} title={cardioName(c)} detail={`${n(c.durationMin)} min · ${c.intensity}${c.manual ? '' : ' · estimate'}`} kcal={c.kcal} plus
            onRemove={() => {
              void safely('remove that cardio', async () => { await actions.deleteCardio(c.id); return true; }).then((ok) => {
                if (ok) { haptics.select(); setRemoved({ ids: [c.id], cardio: c, name: cardioName(c) }); }
              });
            }} />
        ))}
      </View>

      {/* Meal history by day (FormX). */}
      {shown.length === 0 ? (
        <View style={styles.emptyState}>
          <Icon name="fork.knife" size={28} color={color.textFaint} />
          <T variant="headline" color={color.textMuted}>Nothing logged yet</T>
          <T variant="footnote" color={color.textFaint} center>Snap a meal, search for a food, or scan a barcode.</T>
        </View>
      ) : (
        <View style={{ gap: space.lg }}>
          {shown.map((sec) => (
            <View key={sec.date} style={{ gap: space.sm }}>
              <View style={styles.dayHead}>
                <T variant="headline" accessibilityRole="header" style={{ flex: 1 }}>{title(sec.date)}</T>
                <T variant="footnote" color={color.textMuted} tabular>{n(sec.kcal)} kcal</T>
                <Pressy onPress={() => add(sec.date)} accessibilityLabel={`Add food to ${title(sec.date)}`} style={styles.plus}>
                  <Icon name="plus" size={14} color={color.accent} weight="bold" />
                </Pressy>
              </View>
              {sec.meals.map((m) => (
                <MealRow key={m.key} meal={m} editable={m.date >= today} onOpen={() => setOpen(m)} onEdit={() => edit(m)} onRelog={() => relog(m)} onRemove={() => { void remove(m); }} />
              ))}
            </View>
          ))}
          {sections.length > days ? <Button label="Show earlier days" kind="ghost" size="md" onPress={() => setDays((d) => d + 14)} /> : null}
        </View>
      )}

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

      <MealDetailSheet meal={open} mealLabel={open ? MEAL_LABEL[open.meal] : ''} dayLabel={open ? title(open.date) : ''} canEdit={!!open && open.date >= today}
        onClose={() => setOpen(null)}
        onRelog={() => { const m = open; setOpen(null); if (m) relog(m); }}
        onEdit={() => { const m = open; setOpen(null); if (m) edit(m); }}
        onRemove={() => { const m = open; setOpen(null); if (m) void remove(m); }} />
    </View>
  );
}

function Cta({ icon, title, sub, onPress, label, pro }: { icon: SFSymbol; title: string; sub: string; onPress: () => void; label: string; pro?: boolean }) {
  return (
    <Pressy onPress={onPress} style={[styles.cta, pro ? styles.ctaPro : null]} pressedStyle={{ backgroundColor: color.surfacePressed }}
      accessibilityRole="button" accessibilityLabel={label}>
      <View style={[styles.ctaIcon, pro ? { backgroundColor: PRO.glow } : null]}><Icon name={icon} size={20} color={pro ? PRO.text : color.accent} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="subhead" style={{ fontWeight: '600' }}>{title}</T>
        <T variant="caption" color={color.textMuted}>{sub}</T>
      </View>
      {pro ? <ProBadge /> : <Icon name="chevron.right" size={13} color={color.textFaint} weight="bold" />}
    </Pressy>
  );
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** A logged meal (FormX's MealRow): name, time and items, macros, calories; edit (today on), log again, remove. */
function MealRow({ meal, editable, onOpen, onEdit, onRelog, onRemove }: {
  meal: MealGroup; editable: boolean; onOpen: () => void; onEdit: () => void; onRelog: () => void; onRemove: () => void;
}) {
  const macro = MACRO_COLOR();
  const items = meal.entries.length;
  return (
    <View style={styles.mealRow}>
      <Pressy onPress={onOpen} style={styles.mealMain} pressedStyle={{ opacity: 0.7 }} scaleTo={1} accessibilityRole="button"
        accessibilityLabel={`${meal.name}, ${n(meal.totals.kcal)} calories, ${MEAL_LABEL[meal.meal]} at ${clock(meal.loggedAt)}. Opens details`}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.inline}>
            <T variant="subhead" numberOfLines={1} style={{ flexShrink: 1, fontWeight: '600' }}>{meal.name}</T>
            {meal.photo ? <View style={styles.tag}><T variant="caption" color={color.textMuted} style={styles.tagText}>ESTIMATE</T></View> : null}
          </View>
          <T variant="caption" color={color.textMuted} tabular>
            {MEAL_LABEL[meal.meal]} · {clock(meal.loggedAt)}{items > 1 ? ` · ${items} items` : ''}
          </T>
          <T variant="caption" tabular>
            <T variant="caption" color={macro.protein}>P {n(meal.totals.protein)}</T>
            <T variant="caption" color={color.textFaint}>  ·  </T>
            <T variant="caption" color={macro.carbs}>C {n(meal.totals.carbs)}</T>
            <T variant="caption" color={color.textFaint}>  ·  </T>
            <T variant="caption" color={macro.fat}>F {n(meal.totals.fat)}</T>
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T variant="callout" tabular style={{ fontWeight: '700' }}>{n(meal.totals.kcal)}</T>
          <T variant="caption" color={color.textFaint}>kcal</T>
        </View>
      </Pressy>
      <View style={styles.mealActions}>
        {editable ? (
          <Pressy onPress={onEdit} accessibilityLabel={`Edit ${meal.name}`} style={styles.act}><Icon name="pencil" size={14} color={color.accent} /></Pressy>
        ) : null}
        <Pressy onPress={onRelog} accessibilityLabel={`Log ${meal.name} again`} style={styles.act}><Icon name="arrow.clockwise" size={14} color={color.textMuted} /></Pressy>
        <Pressy onPress={onRemove} accessibilityLabel={`Remove ${meal.name}`} style={styles.act}><Icon name="trash" size={14} color={color.textMuted} /></Pressy>
      </View>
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
  draft: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: color.surface, borderWidth: 1, borderColor: color.accent },
  draftDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.accent },
  cta: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: color.surface, minHeight: 64 },
  ctaPro: { borderWidth: 1, borderColor: PRO.line },
  ctaIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: color.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
  mealRow: { borderRadius: radius.lg, backgroundColor: color.surface, overflow: 'hidden' },
  mealMain: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm },
  mealActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.xs, paddingHorizontal: space.sm, paddingBottom: space.xs },
  act: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  emptyState: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl },
}));
