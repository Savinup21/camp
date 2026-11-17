// Daily check-in on its own screen (D17). Answers save as they're given; Done closes and records the result once.
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { newId } from '../src/lib/ids';
import { useLocalDate } from '../src/lib/useLocalDate';
import { useApp } from '../src/state/AppData';
import { checkInFeedback } from '../src/state/checkInFeedback';
import { Button } from '../src/ui/Button';
import { CheckInCard } from '../src/ui/CheckInCard';
import { haptics } from '../src/ui/haptics';
import { T } from '../src/ui/Text';
import { useCheckIn } from '../src/ui/TodayHub';
import { color, GUTTER, space, themed } from '../src/ui/theme';

export default function CheckInScreen() {
  const date = useLocalDate();
  const { data } = useApp();
  const { ctx, checkIn, save, report, sport } = useCheckIn(date);
  const started = data.workouts.some((w) => w.date === date && !w.extra);
  const done = () => {
    report();
    // Medium for a normal check-in; the Warning only when today turns into recovery — once, on submit.
    if (checkIn && checkInFeedback(checkIn) === 'stop') haptics.stop(); else haptics.checkInSubmitted();
    router.back();
  };
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="title2" accessibilityRole="header">Daily check-in</T>
            <T variant="footnote" color={color.textMuted}>10 seconds. Your answers shape today’s session.</T>
          </View>
          <Button label="Close" kind="ghost" size="md" onPress={() => router.back()} />
        </View>
        <CheckInCard
          key={`checkin-${date}`} date={date} checkIn={checkIn} sport={sport}
          hardRecent={ctx.recent.value} hardSoon={ctx.soon.value} recentBecause={ctx.recent.because} soonBecause={ctx.soon.because}
          locked={started} fullScreen newId={newId} onSave={save}
        />
        {started ? <T variant="footnote" color={color.textMuted}>Your session has started, so today’s check-in is locked.</T> : null}
      </ScrollView>
      <View style={styles.footer}>
        <Button label="Done" icon="checkmark" disabled={!checkIn} onPress={done}
          accessibilityHint={checkIn ? 'Saves your check-in and goes back to Today' : 'Answer soreness and energy first'} />
        {!checkIn ? <T variant="caption" color={color.textFaint} center>Answer soreness and energy to finish.</T> : null}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xl, gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.xl, gap: space.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
}));
