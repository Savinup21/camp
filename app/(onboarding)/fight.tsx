import DateTimePicker from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { View } from 'react-native';
import { addDays } from '../../src/engine';
import { campLine } from '../../src/ui/campCopy';
import { localToday } from '../../src/lib/ids';
import { useDraft } from '../../src/state/onboarding';
import { Card, Segmented } from '../../src/ui/controls';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

const toIso = (d: Date) => localToday(d);
const fromIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

export default function FightStep() {
  const { draft, update } = useDraft();
  const has = draft.eventDate !== null;
  const minDate = fromIso(addDays(localToday(), 1));
  return (
    <OnboardingFrame
      step="fight"
      title="Fight coming up?"
      subtitle="Set a date and we’ll build toward it — strength, then power, then a taper."
      cta="Build my week"
      onNext={() => router.push('/building')}
    >
      <Segmented
        options={[{ value: 'no', label: 'No fight booked' }, { value: 'yes', label: 'Yes' }] as const}
        value={has ? 'yes' : 'no'}
        size="lg"
        onChange={(v) => update({ eventDate: v === 'yes' ? draft.eventDate ?? addDays(localToday(), 56) : null })}
      />
      {has ? (
        <View style={{ gap: space.lg }}>
          <Segmented
            options={[{ value: 'fight', label: 'Fight' }, { value: 'tournament', label: 'Tournament' }, { value: 'match', label: 'Match' }] as const}
            value={draft.eventType}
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
          <T variant="callout" color={color.textMuted}>{campLine(draft.eventDate as string)}</T>
        </View>
      ) : (
        <T variant="footnote" color={color.textMuted}>You can start a fight camp any time from the Camp tab.</T>
      )}
    </OnboardingFrame>
  );
}
