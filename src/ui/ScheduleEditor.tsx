// Weekly training grid (§3.1, D1). Tap a day → a session is added (Varies, PM) and its editor opens →
// one tap sets the intensity. "+" adds another session that day. Multiple sessions per day allowed.
// Motion: editor fades in (180ms ease-out), rows reflow — prevents a jarring jump. Occasional use.
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import type { Intensity, Sport, SportSession, Weekday } from '../engine/types';
import { Button } from './Button';
import { Segmented } from './controls';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { DAY_SHORT, sportLabel } from './labels';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, intensityColor, intensityLabel, motion, radius, space, themed, onTint } from './theme';

const INTENSITIES: Intensity[] = ['technical', 'moderate', 'hard', 'varies'];
const layout = LinearTransition.duration(200).easing(motion.easeOut);
const HARD_HINT: Record<Sport, string> = {
  boxing: 'Hard = live sparring or fight pace. Varies = decided on the day.',
  kickboxing: 'Hard = live sparring or fight pace. Varies = decided on the day.',
  muay_thai: 'Hard = live sparring, hard clinch or fight pace. Varies = decided on the day.',
  mma: 'Hard = live sparring or fight pace. Varies = decided on the day.',
  bjj: 'Hard = live rolling at competition pace. Varies = decided on the day.',
  wrestling: 'Hard = live wrestling or competition pace. Varies = decided on the day.',
  other: 'Hard = live, full-intensity work. Varies = decided on the day.',
};

interface Props {
  sessions: SportSession[];
  onChange: (s: SportSession[]) => void;
  newId: () => string;
  sport?: Sport | null;
}

export function ScheduleEditor({ sessions, onChange, newId, sport }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const add = (weekday: Weekday) => {
    const s: SportSession = { id: newId(), weekday, intensity: 'varies', timeOfDay: 'pm' };
    haptics.commit();
    onChange([...sessions, s]);
    setSelected(s.id);
  };
  const patch = (id: string, p: Partial<SportSession>) => onChange(sessions.map((s) => (s.id === id ? { ...s, ...p } : s)));
  const remove = (id: string) => { haptics.commit(); onChange(sessions.filter((s) => s.id !== id)); setSelected(null); };
  const hard = new Set(sessions.filter((s) => s.intensity === 'hard').map((s) => s.weekday)).size;

  return (
    <View style={{ gap: space.sm }}>
      {DAY_SHORT.map((label, i) => {
        const day = i as Weekday;
        const today = sessions.filter((s) => s.weekday === day);
        const editing = today.find((s) => s.id === selected);
        return (
          <Animated.View key={label} layout={layout} style={[styles.row, editing ? styles.rowOpen : null]}>
            <Pressy
              onPress={() => (today.length === 0 ? add(day) : setSelected(editing ? null : today[0].id))}
              accessibilityLabel={today.length === 0 ? `${label}: rest. Tap to add a session` : `${label}: ${today.length} session${today.length > 1 ? 's' : ''}. Tap to edit`}
              style={styles.rowHead}
              scaleTo={0.99}
            >
              <T variant="headline" style={styles.day} color={today.length ? color.text : color.textFaint}>{label}</T>
              <View style={styles.pills}>
                {today.length === 0 ? <T variant="subhead" color={color.textFaint}>Rest — tap to add</T> : null}
                {today.map((s) => (
                  <Pressy key={s.id} onPress={() => { haptics.select(); setSelected(s.id === selected ? null : s.id); }}
                    accessibilityLabel={`${sportLabel(s)}. Tap to edit`}
                    style={[styles.pill, { borderColor: intensityColor[s.intensity] }, s.id === selected ? { backgroundColor: intensityColor[s.intensity] } : null]}>
                    <T variant="footnote" color={s.id === selected ? onTint(intensityColor[s.intensity]) : color.text} style={{ fontWeight: '600' }}>{sportLabel(s)}</T>
                  </Pressy>
                ))}
              </View>
              <Pressy onPress={() => add(day)} accessibilityLabel={`Add a session on ${label}`} style={styles.add}>
                <Icon name="plus" size={16} color={color.textMuted} />
              </Pressy>
            </Pressy>
            {editing ? (
              <Animated.View entering={FadeIn.duration(motion.small).easing(motion.easeOut)} exiting={FadeOut.duration(120)} style={styles.editor}>
                <Segmented
                  options={INTENSITIES.map((v) => ({ value: v, label: intensityLabel[v], tint: intensityColor[v] }))}
                  value={editing.intensity}
                  onChange={(v) => patch(editing.id, { intensity: v })}
                />
                <View style={styles.editorRow}>
                  <View style={{ flex: 1 }}>
                    <Segmented options={[{ value: 'am', label: 'AM' }, { value: 'pm', label: 'PM' }] as const}
                      value={editing.timeOfDay} onChange={(v) => patch(editing.id, { timeOfDay: v })} />
                  </View>
                  <Button label="Remove" kind="danger" size="md" icon="trash" onPress={() => remove(editing.id)} />
                </View>
                <T variant="footnote" color={color.textMuted}>{HARD_HINT[sport ?? 'other']}</T>
              </Animated.View>
            ) : null}
          </Animated.View>
        );
      })}
      <T variant="footnote" color={color.textMuted} style={{ paddingTop: space.xs }}>
        {sessions.length === 0 ? 'No sessions yet — tap a day to add one.'
          : `${sessions.length} session${sessions.length === 1 ? '' : 's'} · ${hard} hard day${hard === 1 ? '' : 's'}`}
      </T>
    </View>
  );
}

const styles = themed(() => ({
  row: { backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border, overflow: 'hidden' },
  rowOpen: { borderColor: color.borderStrong },
  rowHead: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, paddingRight: space.sm, gap: space.md },
  day: { width: 40 },
  pills: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingVertical: space.sm },
  pill: { minHeight: 32, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1.5, justifyContent: 'center' },
  add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceRaised },
  editor: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm },
  editorRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
}));
