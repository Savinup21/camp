import { getSport } from '../../src/sports';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { track } from '../../src/analytics/track';
import { DEFAULT_REMINDER_TIME, REMINDER_TIMES, timeLabel } from '../../src/lib/reminderPlan';
import { requestReminderPermission, setReminderTime } from '../../src/lib/reminders';
import { useDraft } from '../../src/state/onboarding';
import { hardDays } from '../../src/state/onboardingCopy';
import { Button } from '../../src/ui/Button';
import { Segmented } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { T } from '../../src/ui/Text';
import { color, radius, space, themed } from '../../src/ui/theme';

export default function RemindersStep() {
  const { draft } = useDraft();
  const [time, setTime] = useState<string>(DEFAULT_REMINDER_TIME);
  const [busy, setBusy] = useState(false);
  const hasHard = hardDays(draft.sportSessions).length > 0;
  const next = () => router.push('/colours');

  const enable = async () => {
    setBusy(true);
    const granted = await requestReminderPermission();
    track('reminder_permission', { granted });
    await setReminderTime(granted ? time : null);
    setBusy(false);
    next();
  };

  return (
    <OnboardingFrame
      step="reminders"
      title="Want a nudge on lifting days?"
      subtitle="One reminder on days you lift. Nothing on rest days, no spam."
      below={(
        <>
          <Button label={`Remind me at ${timeLabel(time)}`} onPress={enable} loading={busy} />
          <Button label="Not now" kind="ghost" size="md" onPress={() => { track('reminder_permission', { granted: false }); void setReminderTime(null); next(); }} />
        </>
      )}
    >
      <View style={styles.notif} accessibilityLabel="Example reminder">
        <View style={styles.appIcon}><Icon name={getSport(draft.sport).icon} size={16} color={color.bg} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.row}>
            <T variant="footnote" style={{ fontWeight: '600', flex: 1 }}>Camp</T>
            <T variant="caption" color={color.textFaint}>now</T>
          </View>
          <T variant="subhead" style={{ fontWeight: '600' }}>{`Upper · ${draft.sessionMinutes} min today`}</T>
          <T variant="footnote" color={color.textMuted}>
            {hasHard ? 'Hard training tomorrow, so legs stay light. Open Camp to start.' : 'Your session is ready. Open Camp to start.'}
          </T>
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <T variant="headline">When?</T>
        <Segmented options={REMINDER_TIMES.map((t) => ({ value: t, label: timeLabel(t) }))} value={time} onChange={setTime} size="lg" />
        <T variant="footnote" color={color.textFaint}>Change it any time in Settings.</T>
      </View>
    </OnboardingFrame>
  );
}

const styles = themed(() => ({
  notif: { flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border },
  appIcon: { width: 32, height: 32, borderRadius: 8, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
}));
