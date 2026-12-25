// One exercise on the session list (FormX layout): header with menu, Camp's target line, then a set table —
// SET · PREV · KG · REPS · RIR · ✓. Logged rows stay editable (saved on blur); open rows log with the check.
// Tap a set number to mark it warm-up / drop / failure. Long-press a logged row to delete it.
import { memo, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, TextInput, View } from 'react-native';
import { getExercise, loadHint, type LoggedSet, type PlannedExercise, type SetKind, type Units } from '../../engine';
import { parseReps } from '../../engine/reps';
import { isLoaded } from '../../engine/select';
import { boundsFor, KIND_NAME, KIND_SHORT, nextKind, nextRir, parseRow, prevLabel, type DraftRow } from '../../state/sessionView';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { Pressy } from '../Pressy';
import { T } from '../Text';
import { color, radius, space, themed } from '../theme';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });
const fmtRest = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`);
const rirLabel = (r: number) => (r >= 4 ? '4+' : String(r));

export interface CardProps {
  pe: PlannedExercise;
  index: number;
  units: Units;
  done: LoggedSet[];
  prev: LoggedSet[];
  drafts: DraftRow[];
  /** Preview before the session starts: rows show the plan, nothing is loggable. */
  readOnly?: boolean;
  onDraft: (row: number, patch: Partial<DraftRow>) => void;
  onLog: (row: number) => void;
  onEditLogged: (set: LoggedSet) => void;
  onDeleteLogged: (set: LoggedSet) => void;
  onAddSet: () => void;
  onRemoveRow: (row: number) => void;
  onSwap: () => void;
  onRemove: () => void;
  onReorder: () => void;
}

export const ExerciseCard = memo(function ExerciseCard(p: CardProps) {
  const ex = getExercise(p.pe.exerciseId);
  const spec = parseReps(p.pe.reps);
  const loaded = isLoaded(ex);
  const showRir = ex.type !== 'power' && ex.pattern !== 'mobility';
  const hint = loadHint(p.pe);
  const [howTo, setHowTo] = useState(false);
  const allDone = p.done.length >= p.pe.sets;
  const repsCol = spec.unit === 'sec' ? 'SEC' : 'REPS';

  const menu = () => {
    const opts = ['Cancel', 'Swap exercise', 'Reorder exercises', 'Remove exercise'];
    ActionSheetIOS.showActionSheetWithOptions({ title: ex.name, options: opts, cancelButtonIndex: 0, destructiveButtonIndex: 3 }, (i) => {
      if (i === 1) p.onSwap();
      if (i === 2) p.onReorder();
      if (i === 3) p.onRemove();
    });
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.avatar, allDone ? styles.avatarDone : null]}>
          {allDone ? <Icon name="checkmark" size={14} color={color.bg} /> : <T variant="caption" color={color.accent} style={{ fontWeight: '800' }}>{p.index + 1}</T>}
        </View>
        <Pressable style={{ flex: 1 }} onPress={() => setHowTo((v) => !v)} accessibilityRole="button" accessibilityHint="Shows how to do it">
          <T variant="headline" numberOfLines={2}>{ex.name}</T>
        </Pressable>
        {!p.readOnly ? (
          <Pressy onPress={menu} accessibilityLabel={`More options for ${ex.name}`} style={styles.more}>
            <Icon name="ellipsis" size={18} color={color.textMuted} />
          </Pressy>
        ) : null}
      </View>

      <View style={styles.target}>
        <T variant="footnote" color={color.textMuted} tabular>
          {p.pe.sets} × {p.pe.reps}{showRir ? ` · ${p.pe.targetRir} in the tank` : ''} · rest {fmtRest(p.pe.restSec)}
        </T>
        {p.pe.suggestedLoad !== undefined ? (
          <T variant="footnote" color={color.accent}>Try {p.pe.suggestedLoad} {p.units}</T>
        ) : hint ? <T variant="footnote" color={color.accent}>{hint}</T> : null}
        {p.pe.notes ? <T variant="footnote" color={color.textMuted}>{p.pe.notes}</T> : null}
        {howTo ? ex.cues.map((c) => <T key={c} variant="footnote" color={color.textMuted}>• {c}</T>) : null}
      </View>

      <View style={styles.headRow} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <T style={[styles.col, styles.setCol]}>SET</T>
        <T style={[styles.col, styles.flex]}>PREV</T>
        {loaded ? <T style={[styles.col, styles.flex]}>{p.units.toUpperCase()}</T> : null}
        <T style={[styles.col, styles.flex]}>{repsCol}</T>
        {showRir ? <T style={[styles.col, styles.rirCol]}>RIR</T> : null}
        <View style={styles.checkCol} />
      </View>

      {p.done.map((s, i) => (
        <LoggedRow key={s.id} set={s} n={i + 1} prev={p.prev[i]} loaded={loaded} showRir={showRir} pe={p.pe}
          onSave={p.onEditLogged} onDelete={p.onDeleteLogged} name={ex.name} />
      ))}

      {p.drafts.map((d, i) => (
        <OpenRow key={`open-${i}`} row={d} n={p.done.length + i + 1} active={i === 0} prev={p.prev[p.done.length + i]}
          loaded={loaded} showRir={showRir} readOnly={!!p.readOnly} name={ex.name}
          onChange={(patch) => p.onDraft(i, patch)} onLog={() => p.onLog(i)}
          onRemove={p.done.length + i >= p.pe.sets ? () => p.onRemoveRow(i) : undefined} />
      ))}

      {!p.readOnly ? (
        <Pressable style={styles.addSet} onPress={p.onAddSet} accessibilityRole="button" accessibilityLabel={`Add a set to ${ex.name}`}>
          <T variant="subhead" color={color.textMuted} style={{ fontWeight: '700' }}>+ Add set</T>
        </Pressable>
      ) : null}
    </View>
  );
});

function KindBadge({ kind, n, active, onPress, name }: { kind?: SetKind; n: number; active: boolean; onPress?: () => void; name: string }) {
  const label = kind ? KIND_SHORT[kind] : String(n);
  return (
    <Pressable onPress={onPress} disabled={!onPress} hitSlop={6} style={styles.setCol}
      accessibilityRole="button" accessibilityLabel={`${name} set ${n}${kind ? `, ${KIND_NAME[kind]}` : ''}`}
      accessibilityHint={onPress ? 'Changes the set type: warm-up, drop set, to failure' : undefined}>
      <View style={[styles.badge, active ? styles.badgeActive : null, kind ? styles.badgeKind : null]}>
        <T style={[styles.badgeText, { color: kind ? color.warning : active ? color.accent : color.textMuted }]}>{label}</T>
      </View>
    </Pressable>
  );
}

function OpenRow({ row, n, active, prev, loaded, showRir, readOnly, name, onChange, onLog, onRemove }: {
  row: DraftRow; n: number; active: boolean; prev?: LoggedSet; loaded: boolean; showRir: boolean; readOnly: boolean; name: string;
  onChange: (patch: Partial<DraftRow>) => void; onLog: () => void; onRemove?: () => void;
}) {
  return (
    <Pressable style={[styles.row, active && !readOnly ? styles.rowActive : null]} disabled={!onRemove}
      onLongPress={onRemove ? () => Alert.alert('Remove this set?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: onRemove }]) : undefined}>
      <KindBadge kind={row.kind} n={n} active={active} name={name} onPress={readOnly ? undefined : () => { haptics.select(); onChange({ kind: nextKind(row.kind) }); }} />
      <T style={[styles.prev, styles.flex]} numberOfLines={1}>{prevLabel(prev)}</T>
      {loaded ? (
        <TextInput style={[styles.input, styles.flex, readOnly ? styles.inputRo : null]} value={row.load} editable={!readOnly}
          onChangeText={(v) => onChange({ load: v })} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={color.textFaint}
          selectTextOnFocus accessibilityLabel={`${name} set ${n} weight`} maxLength={6} />
      ) : null}
      <TextInput style={[styles.input, styles.flex, readOnly ? styles.inputRo : null]} value={row.reps} editable={!readOnly}
        onChangeText={(v) => onChange({ reps: v })} keyboardType="number-pad" placeholder="0" placeholderTextColor={color.textFaint}
        selectTextOnFocus accessibilityLabel={`${name} set ${n} reps`} maxLength={3} />
      {showRir ? (
        <Pressable style={styles.rirCol} disabled={readOnly} onPress={() => { haptics.select(); onChange({ rir: nextRir(row.rir) }); }}
          accessibilityRole="adjustable" accessibilityLabel={`${name} set ${n}, reps left in the tank`} accessibilityValue={{ text: rirLabel(row.rir) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => onChange({ rir: e.nativeEvent.actionName === 'increment' ? Math.min(4, row.rir + 1) : Math.max(0, row.rir - 1) })}>
          <View style={styles.rirChip}><T style={styles.rirText}>{rirLabel(row.rir)}</T></View>
        </Pressable>
      ) : null}
      <View style={styles.checkCol}>
        {!readOnly ? (
          <Pressable onPress={onLog} style={[styles.logBtn, active ? null : styles.logBtnIdle]} hitSlop={6}
            accessibilityRole="button" accessibilityLabel={`Log ${name} set ${n}`}>
            <Icon name="checkmark" size={16} color={active ? color.bg : color.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

function LoggedRow({ set, n, prev, loaded, showRir, pe, name, onSave, onDelete }: {
  set: LoggedSet; n: number; prev?: LoggedSet; loaded: boolean; showRir: boolean; pe: PlannedExercise; name: string;
  onSave: (s: LoggedSet) => void; onDelete: (s: LoggedSet) => void;
}) {
  const [load, setLoad] = useState(set.load !== undefined ? String(set.load) : '');
  const [reps, setReps] = useState(String(set.reps));
  const commit = () => {
    const r = parseRow({ load, reps }, boundsFor(pe), loaded);
    if ('error' in r) { Alert.alert('Not saved', r.error); setLoad(set.load !== undefined ? String(set.load) : ''); setReps(String(set.reps)); return; }
    if (r.reps === set.reps && (r.load ?? undefined) === set.load) return;
    onSave({ ...set, reps: r.reps, ...(loaded ? { load: r.load } : {}) });
  };
  const del = () => Alert.alert('Delete this set?', 'It comes out of this session and your progress.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => onDelete(set) },
  ]);
  return (
    <Pressable style={styles.row} onLongPress={del} accessibilityActions={[{ name: 'delete', label: 'Delete set' }]}
      onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'delete') del(); }}>
      <KindBadge kind={set.kind} n={n} active={false} name={name} onPress={() => { haptics.select(); onSave({ ...set, kind: nextKind(set.kind) }); }} />
      <T style={[styles.prev, styles.flex]} numberOfLines={1}>{prevLabel(prev)}</T>
      {loaded ? (
        <TextInput style={[styles.edit, styles.flex]} value={load} onChangeText={setLoad} onBlur={commit} keyboardType="decimal-pad"
          selectTextOnFocus accessibilityLabel={`${name} set ${n} weight, logged`} maxLength={6} />
      ) : null}
      <TextInput style={[styles.edit, styles.flex]} value={reps} onChangeText={setReps} onBlur={commit} keyboardType="number-pad"
        selectTextOnFocus accessibilityLabel={`${name} set ${n} reps, logged`} maxLength={3} />
      {showRir ? (
        <Pressable style={styles.rirCol} onPress={() => { haptics.select(); onSave({ ...set, rir: nextRir(set.rir ?? 2) }); }}
          accessibilityRole="button" accessibilityLabel={`${name} set ${n}, reps left in the tank ${set.rir !== undefined ? rirLabel(set.rir) : 'not set'}`}>
          <T style={styles.rirLogged}>{set.rir !== undefined ? rirLabel(set.rir) : '—'}</T>
        </Pressable>
      ) : null}
      <View style={styles.checkCol}>
        <Icon name="checkmark.circle.fill" size={20} color={color.success} />
      </View>
    </Pressable>
  );
}

const styles = themed(() => ({
  card: { borderRadius: radius.lg, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.md },
  avatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceRaised, borderWidth: 1, borderColor: color.borderStrong },
  avatarDone: { backgroundColor: color.success, borderColor: color.success },
  more: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  target: { paddingHorizontal: space.md, paddingTop: 4, paddingBottom: space.sm, gap: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, paddingVertical: 6 },
  col: { color: color.textFaint, fontSize: 10, fontWeight: '700', letterSpacing: 0.5, textAlign: 'center' },
  flex: { flex: 1 },
  setCol: { width: 32, alignItems: 'center' },
  rirCol: { width: 40, alignItems: 'center' },
  checkCol: { width: 40, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, paddingVertical: 8, borderTopWidth: 1, borderTopColor: color.border, minHeight: 52 },
  rowActive: { backgroundColor: color.surfaceRaised },
  badge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  badgeActive: { backgroundColor: color.bg, borderWidth: 1, borderColor: color.accent },
  badgeKind: { borderWidth: 1, borderColor: color.warning },
  badgeText: { fontFamily: MONO, fontSize: 12, fontWeight: '800' },
  prev: { color: color.textFaint, fontFamily: MONO, fontSize: 12, textAlign: 'center' },
  input: {
    backgroundColor: color.bg, borderWidth: 1, borderColor: color.borderStrong, borderRadius: radius.sm - 2, paddingVertical: 8,
    textAlign: 'center', fontFamily: MONO, fontSize: 16, fontWeight: '800', color: color.text, minHeight: 38,
  },
  inputRo: { borderColor: color.border, color: color.textMuted },
  edit: { textAlign: 'center', fontFamily: MONO, fontSize: 15, fontWeight: '700', color: color.text, paddingVertical: 6, minHeight: 36 },
  rirChip: { minWidth: 32, height: 30, borderRadius: radius.sm - 2, borderWidth: 1, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' },
  rirText: { fontFamily: MONO, fontSize: 13, fontWeight: '800', color: color.text },
  rirLogged: { fontFamily: MONO, fontSize: 13, fontWeight: '700', color: color.textMuted },
  logBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: color.success },
  logBtnIdle: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.borderStrong },
  addSet: { alignItems: 'center', justifyContent: 'center', minHeight: 46, borderTopWidth: 1, borderTopColor: color.border },
}));
