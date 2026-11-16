// Weekly recap card (B3): top of Today, from the first open of a new week until dismissed. Free users see it too.
// Motion: none beyond the default — it's a once-a-week card, and dismissing just removes it.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { track } from '../analytics/track';
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';
import { addDays, startOfWeek } from '../engine';
import { useApp } from '../state/AppData';
import { planWeek } from '../state/planCore';
import { buildRecap } from '../state/recap';
import { Card } from './controls';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { sessionWord } from './sportCopy';
import { T } from './Text';
import { color, space } from './theme';

const DISMISSED = 'recap_dismissed_week';
const VIEWED = 'recap_viewed_week';

export function WeeklyRecap({ today }: { today: string }) {
  const { data } = useApp();
  const week = startOfWeek(today);
  const [hidden, setHidden] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    void getDb().then((db) => kvGet(db, DISMISSED)).then((v) => { if (alive) setHidden(v === week); });
    return () => { alive = false; };
  }, [week]);

  const recap = useMemo(() => {
    const p = data.profile;
    if (!p || p.planStartDate >= week) return null; // no full last week to recap yet
    const last = addDays(week, -7);
    const lastPlan = planWeek(data, last, 'full', week);
    const thisPlan = planWeek(data, week, 'full', today);
    const done = data.workouts.filter((w) => w.status === 'finished' && !w.extra && w.date >= last && w.date < week).length;
    return buildRecap({
      lastWeek: lastPlan?.sessions ?? [], doneLastWeek: done,
      thisWeek: thisPlan?.sessions ?? [], sport: thisPlan?.sport ?? data.sport, sessionWord: sessionWord(p.sport),
    });
  }, [data, week, today]);

  const show = hidden === false && recap !== null;
  useEffect(() => {
    if (!show) return;
    void getDb().then(async (db) => {
      if ((await kvGet(db, VIEWED)) === week) return;
      await kvSet(db, VIEWED, week);
      track('weekly_recap_viewed', { changes: recap?.changes.length ?? 0 });
    });
  }, [show, week, recap]);

  if (!show || !recap) return null;
  const dismiss = () => {
    setHidden(true);
    track('weekly_recap_dismissed', {});
    void getDb().then((db) => kvSet(db, DISMISSED, week));
  };

  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.head}>
        <T variant="eyebrow" color={color.accent} style={{ flex: 1 }}>Your week</T>
        <Pressy onPress={dismiss} accessibilityLabel="Dismiss weekly recap" hitSlop={12}>
          <Icon name="xmark" size={14} color={color.textMuted} />
        </Pressy>
      </View>
      <T variant="headline">{recap.headline}</T>
      {recap.changes.length > 0 ? (
        <View style={{ gap: space.xs }}>
          <T variant="footnote" color={color.textMuted}>What the plan changed</T>
          {recap.changes.map((c) => (
            <View key={c} style={styles.line}>
              <Icon name="arrow.triangle.2.circlepath" size={12} color={color.textMuted} />
              <T variant="footnote" style={{ flex: 1 }}>{c}</T>
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ gap: 2 }}>
        <T variant="footnote" color={color.textMuted}>This week</T>
        <T variant="subhead">{recap.liftDays}</T>
        {recap.hardDays ? <T variant="subhead">{recap.hardDays}</T> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  line: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
});
