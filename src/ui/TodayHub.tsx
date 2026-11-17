// Today as the hub (D17): today's scheduled training (Done / Easier / Skipped → the one training record),
// the lift's day controls (Short on time? / Swap), the "Your plan" row and a one-time "How Camp works" card.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActionSheetIOS, View } from 'react-native';
import { track } from '../analytics/track';
import { getDb } from '../db/client';
import { nowIso } from '../db/driver';
import { kvGet, kvSet } from '../db/repos';
import { recommendSplit, startOfWeek, type Intensity, type PlannedSession, type SessionKind, type Variant } from '../engine';
import { HARD_WORD } from '../engine/copy';
import { newId } from '../lib/ids';
import { cardioKcal } from '../nutrition/goals';
import { useApp } from '../state/AppData';
import { planWeek, useAdjustMode } from '../state/plan';
import { readinessOf } from '../state/planCore';
import type { CheckIn } from '../engine/types';
import { lengthOptions, swapOptions, trainingContext, trainingEntry, trainingOn, usualMinutes, type TodayTraining } from '../state/hub';
import { Button } from './Button';
import { Card, Chip } from './controls';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { SPLITS, sportLabel } from './labels';
import { Pressy } from './Pressy';
import { safely } from './safely';
import { T } from './Text';
import { color, intensityColor, radius, space, themed } from './theme';

// ---------- training today ----------
export function TrainingToday({ date }: { date: string }) {
  const { data } = useApp();
  const items = trainingOn(data, date);
  if (items.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <T variant="eyebrow" color={color.textMuted} accessibilityRole="header">Training today</T>
      {items.map((t) => <TrainingCard key={t.session.id} t={t} date={date} />)}
    </View>
  );
}

function TrainingCard({ t, date }: { t: TodayTraining; date: string }) {
  const { data, actions } = useApp();
  const [askIntensity, setAskIntensity] = useState<'done' | 'easier' | null>(null);
  const sport = data.profile?.sport;
  const name = `${HARD_WORD[sport ?? 'other'] === 'sparring' && t.session.intensity === 'hard' ? 'Sparring' : 'Training'} · ${sportLabel(t.session)}`;

  const log = async (result: 'done' | 'easier', intensity?: Intensity) => {
    const minutes = usualMinutes(data.cardio, t.session.id);
    const draft = trainingEntry({ id: newId(), date, session: t.session, sport, result, ...(intensity ? { intensity } : {}), minutes, kcal: 0, loggedAt: nowIso() });
    const entry = { ...draft, kcal: cardioKcal(draft.type, minutes, draft.intensity, data.profile?.bodyweightKg) ?? 0 };
    const ok = await safely('log that training', async () => { await actions.logCardio(entry); return true; });
    if (ok) { haptics.commit(); track('training_marked', { result }); }
  };
  const press = (result: 'done' | 'easier') => (t.session.intensity === 'varies' ? setAskIntensity(result) : void log(result));
  const skip = async () => {
    const ok = await safely('skip that session', async () => {
      await actions.addWeekOverride({ weekStart: startOfWeek(date), op: 'drop', sportSessionId: t.session.id });
      return true;
    });
    if (ok) { haptics.select(); track('training_marked', { result: 'skipped' }); }
  };

  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: intensityColor[t.session.intensity] }]} />
        <T variant="headline" style={{ flex: 1, textDecorationLine: t.status.kind === 'skipped' ? 'line-through' : 'none' }}>{name}</T>
        {t.status.kind === 'logged' ? <Icon name="checkmark.circle.fill" size={20} color={color.success} /> : null}
      </View>
      {t.status.kind === 'pending' && !askIntensity ? (
        <View style={styles.row}>
          <Button label="Done" kind="secondary" icon="checkmark" size="md" style={{ flex: 1 }} onPress={() => press('done')} accessibilityHint="Logs this session as planned" />
          <Button label="Easier" kind="ghost" size="md" style={{ flex: 1 }} onPress={() => press('easier')} accessibilityHint="Logs it one step easier" />
          <Button label="Skipped" kind="ghost" size="md" style={{ flex: 1 }} onPress={skip} accessibilityHint="Marks it skipped; the week re-plans" />
        </View>
      ) : null}
      {askIntensity ? (
        <View style={{ gap: space.xs }}>
          <T variant="footnote" color={color.textMuted}>How hard was it?</T>
          <View style={styles.row}>
            {(['technical', 'moderate', 'hard'] as const).map((i) => (
              <Button key={i} label={i === 'technical' ? 'Technical' : i === 'moderate' ? 'Moderate' : 'Hard'} kind="secondary" size="md" style={{ flex: 1 }}
                onPress={() => { setAskIntensity(null); void log(askIntensity, i); }} />
            ))}
          </View>
        </View>
      ) : null}
      {t.status.kind === 'logged' ? (
        <View style={styles.row}>
          <T variant="footnote" color={color.textMuted} style={{ flex: 1 }}>
            Logged · {t.status.entry.rounds ? `${t.status.entry.rounds}×${t.status.entry.roundMin} min` : `${Math.round(t.status.entry.durationMin)} min`} · {t.status.entry.intensity === 'vigorous' ? 'hard' : t.status.entry.intensity}
          </T>
          <Button label="Edit" kind="ghost" size="md" onPress={() => router.push({ pathname: '/cardio-log', params: { id: (t.status as { entry: { id: string } }).entry.id } })} />
        </View>
      ) : null}
      {t.status.kind === 'skipped' ? (
        <View style={styles.row}>
          <T variant="footnote" color={color.textMuted} style={{ flex: 1 }}>Skipped — your week was re-planned around it.</T>
          <Button label="Undo" kind="ghost" size="md" onPress={() => { const id = (t.status as { overrideId: string }).overrideId; void safely('undo', async () => { await actions.deleteWeekOverride(id); return true; }); }} />
        </View>
      ) : null}
    </Card>
  );
}

// ---------- today's lift: Short on time? / Swap ----------
export function DayControls({ session, date }: { session: PlannedSession; date: string }) {
  const { data, actions } = useApp();
  const p = data.profile;
  if (!p) return null;
  const choice = data.dayChoices?.find((c) => c.date === date);
  const lengths = lengthOptions(p.sessionMinutes);
  const set = (patch: { minutes?: number | null; kind?: SessionKind | null; variant?: Variant | null }, type: string) => {
    void safely('change today', async () => { await actions.setDayChoice(date, patch); return true; }).then((ok) => {
      if (ok) { haptics.select(); track('day_choice', { type }); }
    });
  };
  const askShort = () => ActionSheetIOS.showActionSheetWithOptions(
    { title: 'How long have you got today?', message: `Your plan is ${p.sessionMinutes} min. Less time drops accessories first; more time adds sets to the main lifts. Your plan stays the same.`, options: ['Cancel', ...lengths.map((m) => `${m} min${m < p.sessionMinutes ? ' (less)' : ' (more)'}`)], cancelButtonIndex: 0 },
    (i) => { if (i > 0) set({ minutes: lengths[i - 1] }, lengths[i - 1] < p.sessionMinutes ? 'short' : 'long'); },
  );
  // Tailored to the athlete's split (their override, else the recommended one).
  const split = p.split ?? recommendSplit(p.goal ?? 'all_round', p.liftingDaysPerWeek).split;
  const kinds = swapOptions(data, date, { kind: session.kind, ...(session.variant ? { variant: session.variant } : {}) }, split);
  // Swap → then "how long have you got?" (usual length, or shorter). Both are saved together.
  const askSwap = () => ActionSheetIOS.showActionSheetWithOptions(
    { title: 'Do something else today', message: 'The rest of your week re-plans around it.', options: ['Cancel', ...kinds.map((k) => k.label)], cancelButtonIndex: 0 },
    (i) => {
      if (i === 0) return;
      const pick = kinds[i - 1];
      const lengths = lengthOptions(p.sessionMinutes);
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: 'How long have you got?', message: `${pick.label} today. Less time drops accessories first; more time adds sets.`,
          options: ['Cancel', `Usual (${p.sessionMinutes} min)`, ...lengths.map((m) => `${m} min`)], cancelButtonIndex: 0,
        },
        (j) => {
          if (j === 0) return;
          set({ kind: pick.kind, variant: pick.variant ?? null, minutes: j === 1 ? null : lengths[j - 2] }, j === 1 ? 'swap' : 'swap_time');
        },
      );
    },
  );
  return (
    <View style={styles.chips}>
      {choice?.minutes ? (
        <Chip label={`Back to ${p.sessionMinutes} min`} selected onPress={() => set({ minutes: null }, 'short_undo')} />
      ) : <Chip label="More or less time?" selected={false} onPress={askShort} />}
      {choice?.kind ? (
        <Chip label="Back to the plan" selected onPress={() => set({ kind: null }, 'swap_undo')} />
      ) : kinds.length ? <Chip label="Swap session" selected={false} onPress={askSwap} /> : null}
    </View>
  );
}

// ---------- "Your plan" row ----------
export function PlanRow() {
  const { data } = useApp();
  const p = data.profile;
  if (!p) return null;
  const split = p.split ? SPLITS.find((s) => s.value === p.split)?.label : `${SPLITS.find((s) => s.value === recommendSplit(p.goal ?? 'all_round', p.liftingDaysPerWeek).split)?.label} (recommended)`;
  return (
    <Pressy onPress={() => router.push('/plan-settings')} style={styles.plan} pressedStyle={{ backgroundColor: color.surfacePressed }}
      accessibilityLabel={`Your plan: ${split}, ${p.liftingDaysPerWeek} days, ${p.sessionMinutes} minutes. Edit`}>
      <Icon name="slider.horizontal.3" size={18} color={color.accent} />
      <View style={{ flex: 1 }}>
        <T variant="subhead" style={{ fontWeight: '600' }}>Your plan</T>
        <T variant="caption" color={color.textMuted}>{split} · {p.liftingDaysPerWeek} days · {p.sessionMinutes} min</T>
      </View>
      <T variant="footnote" color={color.accent}>Edit</T>
    </Pressy>
  );
}

// ---------- one-time explainer ----------
const HOW_KEY = 'how_camp_works_seen';
export function HowCampWorks() {
  const [show, setShow] = useState(false);
  useEffect(() => { void getDb().then((db) => kvGet(db, HOW_KEY)).then((v) => setShow(v !== '1')).catch(() => undefined); }, []);
  if (!show) return null;
  const close = () => { setShow(false); void getDb().then((db) => kvSet(db, HOW_KEY, '1')).catch(() => undefined); };
  return (
    <Card style={{ gap: space.sm }}>
      <T variant="headline">How Camp works</T>
      <Step icon="calendar" title="Week — plan" body="Your training days and lifts. Change one week there; your usual week in Your plan." />
      <Step icon="flame.fill" title="Today — do" body="Check in, tick off training (Done / Easier / Skipped), then lift. The plan adjusts to what really happened." />
      <Step icon="list.bullet.rectangle" title="Log — record" body="Everything you’ve done. Add a past day you forgot." />
      <Button label="Got it" kind="secondary" size="md" onPress={close} />
    </Card>
  );
}
function Step({ icon, title, body }: { icon: Parameters<typeof Icon>[0]['name']; title: string; body: string }) {
  return (
    <View style={styles.step}>
      <Icon name={icon} size={16} color={color.accent} />
      <View style={{ flex: 1 }}><T variant="subhead" style={{ fontWeight: '600' }}>{title}</T><T variant="footnote" color={color.textMuted}>{body}</T></View>
    </View>
  );
}


const styles = themed(() => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border },
  step: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
}));

// ---------- check-in (shared by Today and the check-in screen) ----------
export function useCheckIn(date: string) {
  const { data, actions } = useApp();
  const mode = useAdjustMode();
  const ctx = trainingContext(data, date);
  const checkIn = data.checkIns.find((c) => c.date === date) ?? null;
  const save = (c: CheckIn) => { void safely('save your check-in', () => actions.saveCheckIn(c)); };
  /** Once, when the athlete finishes: what they reported and what the plan changed. */
  const report = () => {
    const c = data.checkIns.find((x) => x.date === date);
    if (!c) return;
    track('checkin_submitted', { readiness: readinessOf(c), pain: c.pain ? c.pain.severity : null, hardLaterToday: !!c.hardSoon });
    const adjusted = planWeek(data, startOfWeek(date), mode, date)?.sessions.find((x) => x.date === date);
    (adjusted?.adjustedBy ?? [])
      .filter((r) => ['low_readiness', 'very_low_readiness', 'pain', 'sharp_pain', 'hard_training_soon', 'hard_sport_today', 'many_hard_days'].includes(r))
      .forEach((reason) => track('session_adjusted', { reason }));
  };
  return { ctx, checkIn, save, report, sport: data.profile?.sport ?? 'other' };
}
