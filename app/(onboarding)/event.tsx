import DateTimePicker from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { View } from 'react-native';
import { addDays } from '../../src/engine';
import { eventTypeOptions, getSport } from '../../src/sports';
import { seasonEndFor } from '../../src/state/draftToProfile';
import { seasonLine } from '../../src/ui/campCopy';
import { sportFill } from '../../src/sports/tokens';
import { campLine } from '../../src/ui/campCopy';
import { localToday } from '../../src/lib/ids';
import { useDraft } from '../../src/state/onboarding';
import { Card, Segmented } from '../../src/ui/controls';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

const toIso = (d: Date) => localToday(d);
const fromIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

export default function EventDateStep() {
  const { draft } = useDraft();
  return getSport(draft.sport).periodization === 'season' ? <SeasonStep /> : <EventStep />;
}

/** Season sports (Part 4): the season's first and last game. Optional, like the event date. */
function SeasonStep() {
  const { draft, update } = useDraft();
  const has = draft.eventDate !== null;
  const minDate = fromIso(addDays(localToday(), 1));
  const t = (s: string) => sportFill(s, draft.sport);
  const start = draft.eventDate ?? addDays(localToday(), 42);
  const end = seasonEndFor(start, draft.seasonEnd);
  return (
    <OnboardingFrame
      step="event"
      title={t('{Block} coming up?')}
      subtitle="Add your season dates and we’ll plan around them: power before it starts, fresh legs for games during it."
      cta="Build my week"
      onNext={() => router.push('/source')}
    >
      <Segmented
        options={[{ value: 'no', label: 'No dates yet' }, { value: 'yes', label: 'Yes' }] as const}
        value={has ? 'yes' : 'no'}
        size="lg"
        onChange={(v) => update({ eventDate: v === 'yes' ? start : null, seasonEnd: v === 'yes' ? end : null })}
      />
      {has ? (
        <View style={{ gap: space.md }}>
          <Card style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T variant="headline">{t('First {event}')}</T>
              <DateTimePicker value={fromIso(start)} mode="date" display="compact" themeVariant="dark" accentColor={color.accent}
                minimumDate={minDate} accessibilityLabel={t('First {event} of the season')}
                onValueChange={(_e, d) => { const s2 = toIso(d); update({ eventDate: s2, seasonEnd: seasonEndFor(s2, draft.seasonEnd) }); }} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T variant="headline">{t('Last {event}')}</T>
              <DateTimePicker value={fromIso(end)} mode="date" display="compact" themeVariant="dark" accentColor={color.accent}
                minimumDate={fromIso(start)} accessibilityLabel={t('Last {event} of the season')}
                onValueChange={(_e, d) => update({ seasonEnd: toIso(d) })} />
            </View>
          </Card>
          <T variant="callout" color={color.textMuted}>{seasonLine(start, end, localToday(), draft.sport)}</T>
        </View>
      ) : (
        <T variant="footnote" color={color.textMuted}>{t('You can add season dates any time from the {Block} tab.')}</T>
      )}
    </OnboardingFrame>
  );
}

function EventStep() {
  const { draft, update } = useDraft();
  const has = draft.eventDate !== null;
  const minDate = fromIso(addDays(localToday(), 1));
  const t = (s: string) => sportFill(s, draft.sport);
  const types = eventTypeOptions(draft.sport);
  const eventType = types.some((o) => o.value === draft.eventType) ? draft.eventType : types[0].value;
  return (
    <OnboardingFrame
      step="event"
      title={t('{Event} coming up?')}
      subtitle="Set a date and we’ll build toward it — strength, then power, then a taper."
      cta="Build my week"
      onNext={() => router.push('/source')}
    >
      <Segmented
        options={[{ value: 'no', label: t('No {event} booked') }, { value: 'yes', label: 'Yes' }] as const}
        value={has ? 'yes' : 'no'}
        size="lg"
        onChange={(v) => update({ eventDate: v === 'yes' ? draft.eventDate ?? addDays(localToday(), 56) : null, eventType })}
      />
      {has ? (
        <View style={{ gap: space.lg }}>
          <Segmented
            options={types}
            value={eventType}
            onChange={(v) => update({ eventType: v })}
          />
          <Card style={{ paddingHorizontal: space.sm }}>
            <DateTimePicker
              value={fromIso(draft.eventDate as string)}
              mode="date"
              display="inline"
              themeVariant="dark"
              accentColor={color.accent}
              minimumDate={minDate}
              onValueChange={(_e, d) => update({ eventDate: toIso(d) })}
            />
          </Card>
          <T variant="callout" color={color.textMuted}>{campLine(draft.eventDate as string, localToday(), draft.sport, eventType)}</T>
        </View>
      ) : (
        <T variant="footnote" color={color.textMuted}>{t('You can add a date any time from the {Block} tab.')}</T>
      )}
    </OnboardingFrame>
  );
}
