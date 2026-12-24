// Season (all-sports Part 4): the Camp tab for sports that plan around a season (config periodization 'season').
// Shows the season dates, today's phase and the pre / in / post season blocks. Same Pro gate as Camp mode.
import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import { track } from '../../analytics/track';
import { phaseLabel, phasePurpose, seasonOver, seasonPhase, seasonTimeline, type Season } from '../../engine';
import { localToday } from '../../lib/ids';
import { useApp } from '../../state/AppData';
import { Button } from '../Button';
import { seasonLine } from '../campCopy';
import { Card } from '../controls';
import { EmptyState } from '../EmptyState';
import { haptics } from '../haptics';
import { shortDate } from '../labels';
import { safely } from '../safely';
import { T } from '../Text';
import { color, phaseColor, space, themed } from '../theme';
import { useSport } from '../useSport';

export function SeasonSection() {
  const { data, actions } = useApp();
  const { sport, v, t } = useSport();
  const today = localToday();
  const season = data.season ?? null;

  if (!season) {
    return (
      <Card>
        <EmptyState illustration="noFight" line={t('No {block} dates yet. Add them and your lifting plans around the {block}.')}
          action={{ label: 'Add season dates', onPress: () => router.push('/season-edit'), kind: 'primary' }} />
        <T variant="footnote" color={color.textMuted} center>{t('Power before the {block}, fewer sets and fresh legs during it, lighter lifting after.')}</T>
      </Card>
    );
  }

  const phase = seasonPhase(sport.id, season, today);
  const over = seasonOver(sport.id, season, today);
  const started = today >= season.startDate;
  const blocks = seasonTimeline(sport.id, season);
  const end = () => Alert.alert(
    over || phase === 'post_season' ? t('Close out this {block}?') : t('End this {block} early?'),
    over || phase === 'post_season' ? 'Your plan goes back to off-season training. Your logs stay.' : started
      ? 'Post-season starts tomorrow: lighter lifting for a few weeks, then off-season training. Your logs stay.'
      : 'Your plan goes back to off-season training. Your logs stay.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'End', style: 'destructive', onPress: async () => {
        const ok = await safely('end the season', async () => {
          await (over || phase === 'post_season' || !started ? actions.closeSeason() : actions.endSeason());
          return true;
        });
        if (!ok) return;
        track('camp_ended', { early: !over, season: true });
        haptics.commit();
      } },
    ]);

  return (
    <>
      <T variant="subhead" color={color.textMuted}>{`${shortDate(season.startDate)} – ${shortDate(season.endDate)}`}</T>
      <Card style={{ gap: space.sm }}>
        <View style={styles.phase}>
          <View style={[styles.dot, { backgroundColor: phaseColor[phase] }]} />
          <T variant="headline">{phaseLabel(phase, v)}</T>
        </View>
        <T variant="callout" color={color.textMuted}>{over ? seasonLine(season.startDate, season.endDate, today, sport.id) : phasePurpose(phase, v)}</T>
      </Card>

      {!over ? (
        <Card style={{ gap: space.md }}>
          <T variant="headline">{t('Your {block}')}</T>
          {blocks.map((b) => {
            const now = today >= b.start && today <= b.end;
            return (
              <View key={b.phase} style={styles.block} accessible accessibilityLabel={`${phaseLabel(b.phase, v)}, ${shortDate(b.start)} to ${shortDate(b.end)}${now ? ', now' : ''}`}>
                <View style={[styles.bar, { backgroundColor: phaseColor[b.phase], opacity: now ? 1 : 0.45 }]} />
                <T variant="subhead" style={{ flex: 1, fontWeight: now ? '600' : '400' }}>{phaseLabel(b.phase, v)}{now ? ' · now' : ''}</T>
                <T variant="footnote" color={color.textMuted} tabular>{shortDate(b.start)} – {shortDate(b.end)}</T>
              </View>
            );
          })}
          <T variant="footnote" color={color.textFaint}>Starting points, not coaching rules. Your coach’s call comes first.</T>
        </Card>
      ) : null}

      <View style={{ gap: space.sm }}>
        {!over ? <Button label="Edit season" kind="secondary" icon="calendar" onPress={() => router.push('/season-edit')} /> : null}
        {over ? <Button label="Add next season" icon="plus" onPress={() => router.push('/season-edit?fresh=1')} /> : null}
        <Button label={over || phase === 'post_season' ? 'Close out this season' : 'End season early'} kind="danger" size="md" onPress={end} />
      </View>
    </>
  );
}

const styles = themed(() => ({
  phase: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  block: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 32 },
  bar: { width: 6, height: 24, borderRadius: 3 },
}));

export type { Season };
