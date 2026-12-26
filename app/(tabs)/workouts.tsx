// Workouts tab (2026-12-26, replaces the Camp tab; FormX routines + split screens as inspiration). Free.
// Your split (change it in the preset gallery) → its days as a board, each with the workouts assigned to it →
// every other split's days (assign now, used when you switch) → the library: start, edit, assign, duplicate,
// delete. Camp's engine still schedules the days around sport and runs every safety pass.
import { router } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, View } from 'react-native';
import { SPLIT_BLURB, SPLIT_LABEL, type SplitDayId } from '../../src/engine';
import type { SavedWorkout } from '../../src/engine/types';
import { localToday, newId } from '../../src/lib/ids';
import { useApp } from '../../src/state/AppData';
import { useStartCustomWorkout } from '../../src/state/startCustom';
import { activeSplit, board, dayTag, duplicate, type BoardDay, type BoardSplit } from '../../src/state/workoutsBoard';
import { Button } from '../../src/ui/Button';
import { haptics } from '../../src/ui/haptics';
import { Icon } from '../../src/ui/Icon';
import { Pressy } from '../../src/ui/Pressy';
import { safely } from '../../src/ui/safely';
import { Screen } from '../../src/ui/Screen';
import { T } from '../../src/ui/Text';
import { color, radius, space, themed } from '../../src/ui/theme';

const count = (n: number) => `${n} ${n === 1 ? 'exercise' : 'exercises'}`;

export default function WorkoutsTab() {
  const { data, actions } = useApp();
  const { go, saving } = useStartCustomWorkout();
  const [open, setOpen] = useState<string | null>(null);
  const p = data.profile;
  if (!p) return null;
  const saved = data.savedWorkouts ?? [];
  const split = activeSplit(p);
  const splits = board(saved, split);
  const mine = splits[0]!;
  const others = splits.slice(1);
  const own = p.planStyle === 'own';

  const create = (day?: SplitDayId) => { haptics.select(); router.push({ pathname: '/workout-edit', params: day ? { day } : {} }); };
  const openDay = (day: SplitDayId) => { haptics.select(); router.push({ pathname: '/split-day', params: { day } }); };
  const start = (w: SavedWorkout) => go(localToday(), w.exercises, 'workouts_tab');
  const menu = (w: SavedWorkout) => {
    haptics.select();
    ActionSheetIOS.showActionSheetWithOptions(
      { title: w.name, options: ['Cancel', 'Start now', 'Edit', 'Duplicate', 'Delete'], cancelButtonIndex: 0, destructiveButtonIndex: 4 },
      (i) => {
        if (i === 1) start(w);
        if (i === 2) router.push({ pathname: '/workout-edit', params: { id: w.id } });
        if (i === 3) void safely('duplicate the workout', async () => { await actions.saveWorkout(duplicate(w, newId())); return true; }).then((ok) => { if (ok) haptics.commit(); });
        if (i === 4) {
          Alert.alert(`Delete ${w.name}?`, 'Logged sessions stay in your history.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => { void safely('delete the workout', async () => { await actions.deleteWorkout(w.id); return true; }); } },
          ]);
        }
      },
    );
  };

  return (
    <Screen title="Workouts" edges={['top']}
      accessory={(
        <Pressy onPress={() => create()} accessibilityLabel="Create workout" style={styles.add}>
          <Icon name="plus" size={18} color={color.onAccent} weight="bold" />
        </Pressy>
      )}>
      {/* Your split */}
      <Pressy onPress={() => { haptics.select(); router.push('/split'); }} style={styles.splitCard} pressedStyle={{ backgroundColor: color.surfacePressed }}
        accessibilityRole="button" accessibilityLabel={`Your split: ${SPLIT_LABEL[split]}${p.split ? '' : ', Camp’s pick'}. Change split.`}>
        <View style={{ flex: 1, gap: 4 }}>
          <T variant="eyebrow" color={color.textMuted}>Your split{p.split ? '' : ' · Camp’s pick'}</T>
          <T variant="title3" style={{ fontWeight: '800' }}>{SPLIT_LABEL[split]}</T>
          <T variant="footnote" color={color.textMuted}>{SPLIT_BLURB[split]}</T>
        </View>
        <View style={styles.change}><T variant="footnote" color={color.accent} style={{ fontWeight: '700' }}>Change</T></View>
      </Pressy>

      {/* Board: this split's days */}
      <View style={{ gap: space.sm }}>
        <T variant="eyebrow" color={color.textMuted}>Your days</T>
        {mine.days.map((d) => <DayCard key={d.day.id} d={d} own={own} saving={saving} onOpen={() => openDay(d.day.id)} onStart={start} />)}
        <T variant="caption" color={color.textFaint}>
          {own ? 'Your workouts go on your lifting days. A day with nothing assigned takes one of your other workouts, or Camp’s session.'
            : 'A day with nothing assigned gets Camp’s session. Camp still moves days around your training and keeps heavy work off hard days.'}
        </T>
      </View>

      {/* Every other split's days: assign now, used when you switch. */}
      <View style={{ gap: space.sm }}>
        <T variant="eyebrow" color={color.textMuted}>Other splits</T>
        {others.map((s) => <OtherSplit key={s.split} s={s} open={open === s.split} onToggle={() => { haptics.select(); setOpen(open === s.split ? null : s.split); }} onOpen={openDay} />)}
        <T variant="caption" color={color.textFaint}>Set these up now — they’re used when you switch to that split.</T>
      </View>

      {/* Library */}
      <View style={{ gap: space.sm }}>
        <View style={styles.libHead}>
          <T variant="eyebrow" color={color.textMuted} style={{ flex: 1 }}>All workouts · {saved.length}</T>
        </View>
        {saved.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="dumbbell" size={28} color={color.textFaint} />
            <T variant="headline" color={color.textMuted}>No workouts yet</T>
            <T variant="footnote" color={color.textFaint} center>Tap a day above to start from a template, or build one from scratch.</T>
            <Button label="Create workout" icon="plus" size="md" onPress={() => create()} />
          </View>
        ) : saved.map((w) => {
          const tag = dayTag(w, split, SPLIT_LABEL);
          return (
            <View key={w.id} style={styles.row}>
              <Pressy onPress={() => router.push({ pathname: '/workout-edit', params: { id: w.id } })} onLongPress={() => menu(w)} style={{ flex: 1, paddingVertical: space.sm, gap: 2 }}
                accessibilityLabel={`${w.name}, ${count(w.exercises.length)}${tag ? `, ${tag.text}${tag.waiting ? ', used when you switch split' : ''}` : ', no day'}. Edit.`}>
                <T variant="headline" numberOfLines={1}>{w.name}</T>
                <View style={styles.meta}>
                  <T variant="caption" color={color.textMuted}>{count(w.exercises.length)}</T>
                  {tag ? <View style={[styles.tag, tag.waiting && styles.tagWaiting]}><T variant="caption" color={tag.waiting ? color.textMuted : color.accent} style={styles.tagText} numberOfLines={1}>{tag.text}</T></View> : null}
                </View>
              </Pressy>
              <Pressy onPress={() => start(w)} disabled={saving} style={styles.play} accessibilityLabel={`Start ${w.name}`}>
                <Icon name="play.fill" size={14} color={color.onAccent} />
              </Pressy>
              <Pressy onPress={() => menu(w)} style={styles.more} accessibilityLabel={`More for ${w.name}`}>
                <Icon name="ellipsis" size={16} color={color.textMuted} />
              </Pressy>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

function DayCard({ d, own, saving, onOpen, onStart }: { d: BoardDay; own: boolean; saving: boolean; onOpen: () => void; onStart: (w: SavedWorkout) => void }) {
  const first = d.workouts[0];
  return (
    <Pressy onPress={onOpen} style={styles.day} pressedStyle={{ backgroundColor: color.surfacePressed }} accessibilityRole="button"
      accessibilityLabel={`${d.day.label}: ${d.workouts.length ? d.workouts.map((w) => w.name).join(', ') : own ? 'nothing assigned' : 'Camp’s session'}. Manage day.`}>
      <View style={styles.dayHead}>
        <View style={{ flex: 1 }}>
          <T variant="headline">{d.day.label}</T>
          <T variant="caption" color={color.textMuted}>{d.day.focus}</T>
        </View>
        <Icon name="chevron.right" size={14} color={color.textFaint} />
      </View>
      {d.workouts.length ? d.workouts.map((w) => (
        <View key={w.id} style={styles.assigned}>
          <View style={{ flex: 1 }}>
            <T variant="subhead" style={{ fontWeight: '600' }} numberOfLines={1}>{w.name}</T>
            <T variant="caption" color={color.textMuted}>{count(w.exercises.length)}</T>
          </View>
          {w === first ? <Button label="Start" icon="play.fill" size="md" kind="secondary" loading={saving} onPress={() => onStart(w)} /> : null}
        </View>
      )) : (
        <View style={styles.unassigned}>
          <Icon name="plus.circle" size={16} color={color.textMuted} />
          <T variant="footnote" color={color.textMuted}>{own ? 'Assign a workout or use the template' : 'Camp’s session · assign your own'}</T>
        </View>
      )}
      {d.workouts.length > 1 ? <T variant="caption" color={color.textFaint}>{d.workouts.length} workouts rotate week to week.</T> : null}
    </Pressy>
  );
}

function OtherSplit({ s, open, onToggle, onOpen }: { s: BoardSplit; open: boolean; onToggle: () => void; onOpen: (d: SplitDayId) => void }) {
  return (
    <View style={styles.other}>
      <Pressy onPress={onToggle} style={styles.otherHead} accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel={`${SPLIT_LABEL[s.split]}, ${s.assigned} assigned`}>
        <T variant="subhead" style={{ flex: 1, fontWeight: '700' }}>{SPLIT_LABEL[s.split]}</T>
        {s.assigned ? <T variant="caption" color={color.textMuted}>{s.assigned} assigned</T> : null}
        <Icon name={open ? 'chevron.up' : 'chevron.down'} size={13} color={color.textFaint} />
      </Pressy>
      {open ? s.days.map((d) => (
        <Pressy key={d.day.id} onPress={() => onOpen(d.day.id)} style={styles.otherDay} accessibilityLabel={`${d.day.label}: ${d.workouts.length ? d.workouts.map((w) => w.name).join(', ') : 'nothing assigned'}. Manage day.`}>
          <T variant="subhead" style={{ width: 96, fontWeight: '600' }}>{d.day.label}</T>
          <T variant="footnote" color={d.workouts.length ? color.text : color.textFaint} style={{ flex: 1 }} numberOfLines={1}>
            {d.workouts.length ? d.workouts.map((w) => w.name).join(', ') : 'Nothing yet'}
          </T>
          <Icon name="chevron.right" size={13} color={color.textFaint} />
        </Pressy>
      )) : null}
    </View>
  );
}

const styles = themed(() => ({
  add: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.accent },
  splitCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface },
  change: { paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: `${color.accent}1f` },
  day: { padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface, gap: space.sm },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  assigned: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: color.border },
  unassigned: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: color.border },
  other: { borderRadius: radius.lg, backgroundColor: color.surface, overflow: 'hidden' },
  otherHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, minHeight: 52 },
  otherDay: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, minHeight: 48, borderTopWidth: 1, borderTopColor: color.border },
  libHead: { flexDirection: 'row', alignItems: 'center' },
  empty: { alignItems: 'center', gap: space.xs, padding: space.xl, borderRadius: radius.lg, backgroundColor: color.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.lg, paddingRight: space.sm, borderRadius: radius.md, backgroundColor: color.surface, minHeight: 64 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tag: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, backgroundColor: `${color.accent}1f`, flexShrink: 1 },
  tagWaiting: { backgroundColor: color.surfaceRaised },
  tagText: { fontSize: 11, fontWeight: '700' },
  play: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.accent },
  more: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
