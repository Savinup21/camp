// Recurring weekly training ("Change my usual week", also in Settings). Same grid as onboarding.
// Every change saves immediately; the plan rebuilds from today and history stays.
import { ScrollView, StyleSheet } from 'react-native';
import { newId } from '../src/lib/ids';
import { useApp } from '../src/state/AppData';
import { safely } from '../src/ui/safely';
import { ScheduleEditor } from '../src/ui/ScheduleEditor';
import { T } from '../src/ui/Text';
import { color, GUTTER, space } from '../src/ui/theme';

import { REBUILD_NOTE } from '../src/ui/labels';

export default function Schedule() {
  const { data, actions } = useApp();
  if (!data.profile) return null;
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <T variant="footnote" color={color.textMuted}>
        Your normal training week. For a one-off change, edit the day on the Week tab instead. {REBUILD_NOTE}
      </T>
      <ScheduleEditor
        sessions={data.sport}
        onChange={(s) => { void safely('save your schedule', () => actions.replaceSchedule(s)); }}
        newId={newId}
        sport={data.profile.sport}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.xxl, gap: space.lg },
});
