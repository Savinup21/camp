// Create or edit the season (all-sports Part 4). ?fresh=1 starts a new season (closing the old one).
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { track } from '../src/analytics/track';
import { addDays, daysBetween } from '../src/engine';
import { localToday, newId } from '../src/lib/ids';
import { useApp } from '../src/state/AppData';
import { seasonEndFor } from '../src/state/draftToProfile';
import { Button } from '../src/ui/Button';
import { seasonLine } from '../src/ui/campCopy';
import { Card } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { shortDate } from '../src/ui/labels';
import { safely } from '../src/ui/safely';
import { T } from '../src/ui/Text';
import { color, GUTTER, space, themed } from '../src/ui/theme';
import { useSport } from '../src/ui/useSport';

const fromIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

export default function SeasonEdit() {
  const { fresh } = useLocalSearchParams<{ fresh?: string }>();
  const { data, actions } = useApp();
  const today = localToday();
  const existing = fresh ? null : data.season ?? null;
  const { sport, t } = useSport();
  const [start, setStart] = useState(existing?.startDate ?? addDays(today, 42));
  const [end, setEnd] = useState(seasonEndFor(existing?.startDate ?? addDays(today, 42), existing?.endDate));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const endDate = seasonEndFor(start, end);
    const ok = await safely('save your season', async () => {
      if (!existing && data.season) await actions.closeSeason();
      await actions.saveSeason(existing
        ? { ...existing, startDate: start, endDate }
        : { id: newId(), startDate: start, endDate, createdAt: today, active: true });
      return true;
    });
    if (!ok) { setSaving(false); return; }
    track(existing ? 'camp_edited' : 'camp_created', { weeksOut: Math.ceil(daysBetween(today, start) / 7), season: true });
    haptics.success();
    router.back();
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={{ gap: 2 }}>
        <T variant="title2">{t(existing ? 'Edit {block}' : 'New {block}')}</T>
        <T variant="footnote" color={color.textMuted}>Your plan rebuilds around the new dates straight away.</T>
      </View>
      <Card style={{ gap: space.md }}>
        <View style={styles.row}>
          <T variant="headline">{t('First {event}')}</T>
          <DateTimePicker value={fromIso(start)} mode="date" display="compact" themeVariant="dark" accentColor={color.accent}
            accessibilityLabel={t('First {event} of the season')}
            onValueChange={(_e, d) => { const s = localToday(d); setStart(s); setEnd(seasonEndFor(s, end)); }} />
        </View>
        <View style={styles.row}>
          <T variant="headline">{t('Last {event}')}</T>
          <DateTimePicker value={fromIso(end)} mode="date" display="compact" themeVariant="dark" accentColor={color.accent}
            minimumDate={fromIso(start)} accessibilityLabel={t('Last {event} of the season')}
            onValueChange={(_e, d) => setEnd(localToday(d))} />
        </View>
      </Card>
      <T variant="callout" color={color.textMuted}>{seasonLine(start, seasonEndFor(start, end), today, sport.id, shortDate)}</T>
      <Button label={existing ? 'Save' : 'Start season'} onPress={save} loading={saving} />
      <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.xl, paddingBottom: space.xxxl, gap: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
}));
