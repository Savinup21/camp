// Create or edit the fight camp. ?fresh=1 starts a new camp (closing the old one).
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { track } from '../src/analytics/track';
import { addDays, daysBetween, type Camp } from '../src/engine';
import { localToday, newId } from '../src/lib/ids';
import { useApp } from '../src/state/AppData';
import { Button } from '../src/ui/Button';
import { eventTypeOptions } from '../src/sports';
import { campLine } from '../src/ui/campCopy';
import { useSport } from '../src/ui/useSport';
import { Card, Segmented } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, space, themed } from '../src/ui/theme';

const fromIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

export default function CampEdit() {
  const { fresh } = useLocalSearchParams<{ fresh?: string }>();
  const { data, actions } = useApp();
  const today = localToday();
  const existing = fresh ? null : data.camp;
  const { sport, t } = useSport();
  const [eventDate, setEventDate] = useState(existing?.eventDate ?? addDays(today, 56));
  const [eventType, setEventType] = useState<Camp['eventType']>(existing?.eventType ?? sport.vocab.eventTypes[0].id);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const ok = await safely('save your camp', async () => {
      if (!existing && data.camp) await actions.closeCamp();
      await actions.saveCamp(existing
        ? { ...existing, eventDate, eventType }
        : { id: newId(), eventDate, eventType, createdAt: today, active: true });
      return true;
    });
    if (!ok) { setSaving(false); return; }
    if (!existing) track('camp_created', { weeksOut: Math.ceil(daysBetween(today, eventDate) / 7) });
    else track('camp_edited', { weeksOut: Math.ceil(daysBetween(today, eventDate) / 7) });
    haptics.success();
    router.back();
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={{ gap: 2 }}>
        <T variant="title2">{t(existing ? 'Edit {block}' : 'New {block}')}</T>
        <T variant="footnote" color={color.textMuted}>Your plan rebuilds around the new date straight away.</T>
      </View>
      <Segmented options={eventTypeOptions(sport.id, existing?.eventType)} value={eventType} onChange={setEventType} />
      <Card style={{ paddingHorizontal: space.sm }}>
        <DateTimePicker value={fromIso(eventDate)} mode="date" display="inline" themeVariant="dark" accentColor={color.accent}
          minimumDate={fromIso(addDays(today, 1))} onValueChange={(_e, d) => setEventDate(localToday(d))} />
      </Card>
      <T variant="callout" color={color.textMuted}>{campLine(eventDate, today, sport.id, eventType)}</T>
      <Button label={existing ? 'Save' : 'Start camp'} onPress={save} loading={saving} />
      <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.xl, paddingBottom: space.xxxl, gap: space.lg },
}));
