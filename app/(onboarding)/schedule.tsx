import DateTimePicker from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { addDays } from '../../src/engine';
import { eventTypeOptions } from '../../src/sports';
import { sportFill } from '../../src/sports/tokens';
import { localToday } from '../../src/lib/ids';
import { Segmented } from '../../src/ui/controls';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { HARD_WORD } from '../../src/engine/copy';
import { newId } from '../../src/lib/ids';
import { useDraft } from '../../src/state/onboarding';
import { Icon } from '../../src/ui/Icon';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { Pressy } from '../../src/ui/Pressy';
import { ScheduleEditor } from '../../src/ui/ScheduleEditor';
import { T } from '../../src/ui/Text';
import { color, motion, radius, space, themed } from '../../src/ui/theme';

export default function ScheduleStep() {
  const { draft, update } = useDraft();
  return (
    <OnboardingFrame
      step="schedule"
      title="Weekly sport schedule"
      subtitle="Tap a day to add a session, then say how hard it usually is: light technical, moderate or hard / sparring. You can edit this any time."
      cta={draft.sportSessions.length === 0 ? 'Skip for now' : 'Continue'}
      onNext={() => router.push('/experience')}
    >
      <VariesHelp hard={HARD_WORD[draft.sport ?? 'other']} />
      <ScheduleEditor sessions={draft.sportSessions} onChange={(s) => update({ sportSessions: s })} newId={newId} sport={draft.sport} />
      <Competition />
    </OnboardingFrame>
  );
}

const toIso = (d: Date) => localToday(d);
const fromIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

/** Competition (optional, §3.2: never required). A date turns on fight preparation; it can be added later too. */
function Competition() {
  const { draft, update } = useDraft();
  const t = (x: string) => sportFill(x, draft.sport);
  const types = eventTypeOptions(draft.sport);
  const eventType = types.some((o) => o.value === draft.eventType) ? draft.eventType : types[0].value;
  const has = draft.eventDate !== null;
  return (
    <View style={styles.comp}>
      <T variant="headline">{t('Competition coming up? (optional)')}</T>
      <Segmented options={[{ value: 'no', label: 'Not now' }, { value: 'yes', label: 'Yes' }] as const} value={has ? 'yes' : 'no'}
        onChange={(v) => update({ eventDate: v === 'yes' ? draft.eventDate ?? addDays(localToday(), 56) : null, eventType })} />
      {has ? (
        <>
          <Segmented options={types} value={eventType} onChange={(v) => update({ eventType: v })} />
          <View style={styles.compRow}>
            <T variant="subhead" style={{ flex: 1 }}>Date</T>
            <DateTimePicker value={fromIso(draft.eventDate as string)} mode="date" display="compact" themeVariant="dark" accentColor={color.accent}
              minimumDate={fromIso(addDays(localToday(), 1))} accessibilityLabel="Competition date"
              onValueChange={(_e, d) => update({ eventDate: toIso(d) })} />
          </View>
        </>
      ) : null}
    </View>
  );
}

/** For gyms where every class is different: what to enter now, and what to do each day. Matches how the planner works. */
function VariesHelp({ hard }: { hard: string }) {
  const [open, setOpen] = useState(false);
  const steps: { title: string; body: string }[] = [
    { title: 'Add the days you train', body: 'Tap each day you usually train. Leave it on Varies — that’s the default.' },
    { title: 'Mark Hard only if it’s hard most weeks', body: `E.g. ${hard} every Thursday. The plan keeps heavy legs away from Hard days. Varies days are planned like a medium day.` },
    { title: 'Each morning, check in', body: 'Today asks “Hard training later today or tomorrow?”. Say Yes on a hard day and that day’s lifting eases off.' },
    { title: 'After training, tap Done', body: 'On Today, tap Done on the session — for a Varies day it asks how hard it was. Tomorrow’s plan uses that.' },
    { title: 'A different week?', body: 'Change just that week on the Week tab. Your usual week stays the same.' },
  ];
  return (
    <View style={styles.box}>
      <Pressy onPress={() => setOpen((o) => !o)} style={styles.head} accessibilityRole="button"
        accessibilityState={{ expanded: open }} accessibilityLabel="Martial arts training varies each day? Show how to set it up">
        <Icon name="questionmark.circle" size={18} color={color.accent} />
        <T variant="subhead" style={{ flex: 1, fontWeight: '600' }}>Martial arts training varies each day?</T>
        <Icon name={open ? 'chevron.up' : 'chevron.down'} size={14} color={color.textMuted} />
      </Pressy>
      {open ? (
        <Animated.View entering={FadeIn.duration(motion.small)} style={styles.steps}>
          {steps.map((s, i) => (
            <View key={s.title} style={styles.step}>
              <View style={styles.num}><T variant="caption" color={color.onAccent} style={{ fontWeight: '700' }}>{i + 1}</T></View>
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="subhead" style={{ fontWeight: '600' }}>{s.title}</T>
                <T variant="footnote" color={color.textMuted}>{s.body}</T>
              </View>
            </View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  comp: { gap: space.sm, paddingTop: space.sm },
  compRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  box: { borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingHorizontal: space.md },
  steps: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.md },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  num: { width: 22, height: 22, borderRadius: 11, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
}));
