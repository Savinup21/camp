// Daily check-in (§3.2, D2). Once per day; editable until the session starts.
// 1. Hard training in the last 24h?  2. Hard training later today or tomorrow?  — both prefilled from the
//    schedule (one-week changes included), the athlete corrects them. "Varies" days aren't prefilled as hard.
// 3. Soreness  4. Energy — big tappable numbers  (+ optional pain → region + mild / sharp).
// Saves once soreness + energy are answered.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { cap, REGION_NAME, SESSION_WORD } from '../engine/copy';
import type { BodyRegion, CheckIn, Sport } from '../engine/types';
import { readinessOf } from '../state/planCore';
import { Button } from './Button';
import { Card, Chip, Segmented } from './controls';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, motion, space } from './theme';
import { recentQuestion, soonQuestion, soonSummary } from './sportCopy';

const REGIONS: BodyRegion[] = ['neck', 'shoulder', 'elbow', 'wrist_hand', 'lower_back', 'hip', 'knee', 'ankle', 'other'];
const SCALE = [1, 2, 3, 4, 5] as const;
const layout = LinearTransition.duration(200).easing(motion.easeOut);


export const READINESS_COPY = {
  green: { label: 'Good to go', tint: color.success, icon: 'bolt.fill' },
  amber: { label: 'Bit beat up — eased off', tint: color.warning, icon: 'gauge.with.dots.needle.33percent' },
  red: { label: 'Running on empty', tint: color.danger, icon: 'battery.25percent' },
} as const;

interface Props {
  date: string;
  checkIn: CheckIn | null;
  sport: Sport;
  /** Prefill for "hard training in the last 24h?" (from the schedule). */
  hardRecent: boolean;
  /** Prefill for "hard training later today or tomorrow?" (from the schedule). */
  hardSoon: boolean;
  /** Why each answer was prefilled (shown under the question). */
  recentBecause?: string | null;
  soonBecause?: string | null;
  /** The session has started — the check-in can't change it any more. */
  locked?: boolean;
  /** Own screen: questions always open; the screen provides Done. */
  fullScreen?: boolean;
  /** Summary "Edit" opens the check-in screen instead of expanding in place. */
  onEdit?: () => void;
  onSave: (c: CheckIn) => void;
  newId: () => string;
}

interface State { recent: boolean; soon: boolean; soreness: CheckIn['soreness'] | null; energy: CheckIn['energy'] | null; pain: CheckIn['pain'] }
const YES_NO = [{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }] as const;
const yn = (b: boolean) => (b ? 'yes' : 'no');

export function CheckInCard({ date, checkIn, sport, hardRecent, hardSoon, recentBecause, soonBecause, locked = false, fullScreen = false, onEdit, onSave, newId }: Props) {
  const [editing, setEditing] = useState(!checkIn);
  const [painOpen, setPainOpen] = useState(!!checkIn?.pain);
  const [st, setSt] = useState<State>({
    recent: checkIn?.hardSportLast24h ?? hardRecent,
    soon: checkIn?.hardSoon ?? hardSoon,
    soreness: checkIn?.soreness ?? null,
    energy: checkIn?.energy ?? null,
    pain: checkIn?.pain ?? null,
  });

  const set = (p: Partial<State>) => {
    const next = { ...st, ...p };
    setSt(next);
    if (next.soreness === null || next.energy === null) return;
    onSave({
      id: checkIn?.id ?? newId(), date, hardSportLast24h: next.recent, hardSoon: next.soon,
      soreness: next.soreness, energy: next.energy, pain: next.pain,
    });
    if (!checkIn && !painOpen && !fullScreen) setEditing(false); // first save collapses; anything else via Edit
  };

  if (checkIn && ((!editing && !fullScreen) || locked)) {
    const r = READINESS_COPY[readinessOf(checkIn)];
    const t = [checkIn.hardSportLast24h ? `Hard ${SESSION_WORD[sport]} recently` : null, checkIn.hardSoon ? soonSummary(sport) : null].filter(Boolean).join(' · ');
    const extra = [t || null, checkIn.pain ? `${cap(REGION_NAME[checkIn.pain.region])} · ${checkIn.pain.severity}` : null].filter(Boolean).join(' · ');
    return (
      <Animated.View layout={layout}>
        <Card style={styles.summary}>
          <Icon name={r.icon} size={18} color={r.tint} />
          <View style={{ flex: 1 }}>
            <T variant="headline" color={r.tint}>{r.label}</T>
            {extra ? <T variant="footnote" color={color.textMuted}>{extra}</T> : null}
          </View>
          {locked ? (
            <T variant="caption" color={color.textFaint} accessibilityLabel="Check-in locked: your session has started">Locked</T>
          ) : <Button label="Edit" kind="ghost" size="md" onPress={() => (onEdit ? onEdit() : setEditing(true))} />}
        </Card>
      </Animated.View>
    );
  }

  return (
    <Animated.View layout={layout} entering={FadeIn.duration(motion.small)}>
      <Card style={{ gap: space.lg }}>
        <View style={styles.head}>
          <T variant="eyebrow" color={color.accent}>Daily check-in</T>
          <T variant="caption" color={color.textFaint}>10 sec</T>
        </View>

        <Question label={recentQuestion(sport)}>
          <Segmented options={YES_NO} value={yn(st.recent)} onChange={(v) => set({ recent: v === 'yes' })} size="lg" />
          {recentBecause && !checkIn ? <T variant="caption" color={color.textFaint}>{recentBecause}</T> : null}
        </Question>
        <Question label={soonQuestion(sport)}>
          <Segmented options={YES_NO} value={yn(st.soon)} onChange={(v) => set({ soon: v === 'yes' })} size="lg" />
          {soonBecause && !checkIn ? <T variant="caption" color={color.textFaint}>{soonBecause}</T> : null}
        </Question>

        <Question label="How sore?" left="Fresh" right="Wrecked">
          <Segmented options={SCALE.map((v) => ({ value: v, label: String(v) }))} value={st.soreness} onChange={(soreness) => set({ soreness })} size="lg" />
        </Question>
        <Question label="Energy?" left="Flat" right="Great">
          <Segmented options={SCALE.map((v) => ({ value: v, label: String(v) }))} value={st.energy} onChange={(energy) => set({ energy })} size="lg" />
        </Question>

        {!painOpen ? (
          <Pressy onPress={() => setPainOpen(true)} style={styles.painLink} accessibilityLabel="Something hurting? Add pain">
            <Icon name="cross.case" size={16} color={color.textMuted} />
            <T variant="subhead" color={color.textMuted}>Something hurting?</T>
          </Pressy>
        ) : (
          <Animated.View entering={FadeIn.duration(motion.small)} style={{ gap: space.sm }}>
            <T variant="subhead">Where?</T>
            <View style={styles.chips}>
              <Chip label="Nothing" selected={st.pain === null} onPress={() => set({ pain: null })} tint={color.text} />
              {REGIONS.map((r) => (
                <Chip key={r} label={cap(REGION_NAME[r])} selected={st.pain?.region === r}
                  onPress={() => set({ pain: { region: r, severity: st.pain?.severity ?? 'mild' } })} />
              ))}
            </View>
            {st.pain ? (
              <Segmented options={[{ value: 'mild', label: 'Mild / niggle' }, { value: 'sharp', label: 'Sharp' }] as const}
                value={st.pain.severity} onChange={(severity) => set({ pain: { region: st.pain!.region, severity } })} />
            ) : null}
          </Animated.View>
        )}

        {checkIn && !fullScreen ? <Button label="Done" kind="secondary" size="md" onPress={() => setEditing(false)} /> : null}
      </Card>
    </Animated.View>
  );
}

function Question({ label, left, right, children }: { label: string; left?: string; right?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <T variant="subhead">{label}</T>
      {children}
      {left && right ? (
        <View style={styles.scaleEnds}>
          <T variant="caption" color={color.textFaint}>{left}</T>
          <T variant="caption" color={color.textFaint}>{right}</T>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  painLink: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  scaleEnds: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.xs },
});
