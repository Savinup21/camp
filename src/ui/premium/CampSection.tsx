import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { addDays, campStatus, campWeekMarkers, mentionsWeightCut, phaseLabel, phasePurpose, phaseTimeline, recoveryStart, WEIGHT_CUT_MESSAGE, type Camp, type Sport } from '../../engine';
import { track } from '../../analytics/track';
import { MSG } from '../../engine/copy';
import { localToday } from '../../lib/ids';
import { usePro } from '../../purchases/ProProvider';
import { useApp } from '../../state/AppData';
import { LockedCard } from '../../ui/Locked';
import { Button } from '../../ui/Button';
import { countdown, eventTypeLabel } from '../../ui/campCopy';
import { useSport } from '../../ui/useSport';
import { campPitch } from '../../ui/sportCopy';
import { Card } from '../../ui/controls';
import { EmptyState } from '../../ui/EmptyState';
import { noFightLine } from '../../ui/emptyCopy';
import { haptics } from '../../ui/haptics';
import { safely } from '../../ui/safely';
import { Icon } from '../../ui/Icon';
import { shortDate } from '../../ui/labels';
import { PhaseTimeline } from '../../ui/PhaseTimeline';
import { getSport } from '../../sports';
import { SeasonSection } from './SeasonSection';
import { T } from '../../ui/Text';
import { color, phaseColor, radius, space, themed } from '../../ui/theme';

/** Camp (fight countdown, phases, recovery week, private note). Lives in the Premium tab. */
export function CampSection() {
  const { data, actions } = useApp();
  const today = localToday();
  const camp = data.camp;
  const profile = data.profile;
  const { pro } = usePro();
  const { v, t } = useSport();
  if (!profile) return null;
  const isSeason = getSport(profile.sport).periodization === 'season';

  if (!pro) {
    return (
      <>
        <LockedCard
          title={isSeason ? (data.season ? t('Your {block} dates are saved') : t('{Block} mode')) : camp ? t('Your {event} date is saved') : t('{Block} mode')}
          body={isSeason
            ? `${campPitch(profile.sport)} Pro plans your pre-season, in-season and post-season around your dates.`
            : `${campPitch(profile.sport)} Pro builds toward the date: base, max strength, power, then a taper so you show up fresh.`}
          source="camp"
        />
      </>
    );
  }

  if (isSeason) return <SeasonSection />;

  if (!camp) {
    return (
      <>
        <Card>
          <EmptyState illustration="noFight" line={noFightLine(profile.sport)}
            action={{ label: 'Add date', onPress: () => router.push('/camp-edit'), kind: 'primary' }} />
          <T variant="footnote" color={color.textMuted} center>Strength first, then power, then a taper so you show up fresh.</T>
        </Card>
      </>
    );
  }

  const opts = { experience: profile.experience, ageBand: profile.ageBand };
  const s = campStatus(camp, today, opts);
  const segments = phaseTimeline(camp, opts);
  // Over = the event passed, or the camp was ended early (straight into the recovery week).
  const after = s.daysOut < 0 || !!camp.endedAt;
  const endCamp = () => Alert.alert(
    after ? 'Close out this camp?' : 'End this camp early?',
    after ? 'Your plan goes back to normal training. Your logs stay.' : 'You’ll go straight into an easy recovery week, then back to normal training. Your logs stay.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'End camp', style: 'destructive', onPress: async () => {
      const ok = await safely('end the camp', async () => { await (after ? actions.closeCamp() : actions.endCamp()); return true; });
      if (!ok) return;
      if (!after) track('camp_ended', { early: true });
      else if (!camp.endedAt) track('camp_ended', { early: false });
      haptics.commit();
    } },
  ]);

  return (
    <>
      <T variant="subhead" color={color.textMuted}>{`${eventTypeLabel(profile.sport, camp.eventType)} · ${shortDate(camp.eventDate)}`}</T>
      {!after ? (
        <Card style={{ gap: space.sm }}>
          <T variant="eyebrow" color={color.textMuted}>{s.daysOut === 0 ? `${eventTypeLabel(profile.sport, camp.eventType)} day` : 'Countdown'}</T>
          <T variant="number" tabular>{s.daysOut === 0 ? 'Go get it.' : countdown(s)}</T>
          <View style={styles.phase}>
            <View style={[styles.dot, { backgroundColor: phaseColor[s.phase] }]} />
            <T variant="headline">{s.phase === 'general' ? t('{Block} hasn’t started') : phaseLabel(s.phase, v)}</T>
          </View>
          <T variant="callout" color={color.textMuted}>
            {s.phase === 'general' ? t(MSG.campCountdown(s.weeksOut)) : phasePurpose(s.phase, v)}
          </T>
        </Card>
      ) : (
        <PostEvent doneLine={t(MSG.postEvent)} recoveryUntil={s.postEventRecovery ? addDays(recoveryStart(camp), 6) : null} early={!!camp.endedAt && camp.endedAt <= camp.eventDate} reflection={data.campNote ?? undefined}
          onSave={(t) => safely('save your note', async () => { await actions.saveReflection(t); return true; }).then((ok) => !!ok)} />
      )}

      {segments.length > 0 && !after ? (
        <Card style={{ gap: space.md }}>
          <T variant="headline">{t('Your {block}')}</T>
          <PhaseTimeline segments={segments} today={today} markers={campWeekMarkers(camp, segments[0].start)} />
        </Card>
      ) : null}

      <View style={{ gap: space.sm }}>
        {!after ? <Button label="Edit camp" kind="secondary" icon="calendar" onPress={() => router.push('/camp-edit')} /> : null}
        {after ? <Button label="Start a new camp" icon="plus" onPress={() => router.push('/camp-edit?fresh=1')} /> : null}
        <Button label={after ? 'Close out this camp' : 'End camp early'} kind="danger" size="md" onPress={endCamp} />
      </View>
      <PastCamps camps={data.camps.filter((c) => c.id !== camp.id)} sport={profile.sport} />
    </>
  );
}

/** §3.5: past camps listed with their dates. */
function PastCamps({ camps, sport }: { camps: Camp[]; sport: Sport }) {
  const past = camps.filter((c) => !c.active);
  if (past.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <T variant="eyebrow" color={color.textMuted}>Past camps</T>
      {past.map((c) => (
        <Card key={c.id} style={styles.pastRow}>
          <Icon name="flag.checkered" size={16} color={color.textMuted} />
          <T variant="subhead" style={{ flex: 1 }}>{eventTypeLabel(sport, c.eventType)}</T>
          <T variant="footnote" color={color.textMuted} tabular>
            {shortDate(c.createdAt)} – {shortDate(c.endedAt && c.endedAt < c.eventDate ? c.endedAt : c.eventDate)}{c.endedAt && c.endedAt < c.eventDate ? ' · ended early' : ''}
          </T>
        </Card>
      ))}
    </View>
  );
}

function PostEvent({ doneLine, recoveryUntil, early, reflection, onSave }: { doneLine: string; recoveryUntil: string | null; early: boolean; reflection?: string; onSave: (t: string) => Promise<boolean> }) {
  const [text, setText] = useState(reflection ?? '');
  const [saved, setSaved] = useState(!!reflection);
  const flagged = mentionsWeightCut(text);
  return (
    <>
      <Card style={{ gap: space.sm }}>
        <T variant="title3">{recoveryUntil ? 'Recovery week' : 'Camp complete'}</T>
        <T variant="callout" color={color.textMuted}>
          {recoveryUntil
            ? `${early ? 'Camp ended early.' : doneLine} Easy sessions until ${shortDate(recoveryUntil)}, then back to your normal plan.`
            : 'Back to normal training. Start a new camp when the next one’s booked.'}
        </T>
      </Card>
      <Card style={{ gap: space.md }}>
        <T variant="headline">How did it go?</T>
        <TextInput
          value={text}
          onChangeText={(t) => { setText(t); setSaved(false); }}
          placeholder="Result, what worked, what you’d change…"
          placeholderTextColor={color.textFaint}
          multiline
          maxLength={2000}
          style={styles.input}
          accessibilityLabel="How did it go?"
        />
        <View style={styles.local}>
          <Icon name="iphone" size={13} color={color.textMuted} />
          <T variant="footnote" color={color.textMuted}>Only on this phone</T>
        </View>
        {flagged ? <T variant="footnote" color={color.warning} accessibilityLiveRegion="polite">{WEIGHT_CUT_MESSAGE}</T> : null}
        <Button label={saved ? 'Saved' : 'Save'} kind="secondary" size="md" disabled={saved || text.trim().length === 0}
          onPress={async () => { if (await onSave(text.trim())) { haptics.commit(); setSaved(true); } }} />
      </Card>
    </>
  );
}

const styles = themed(() => ({
  phase: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pastRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  local: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -space.sm },
  input: {
    minHeight: 120, color: color.text, fontSize: 17, lineHeight: 22, padding: space.md,
    backgroundColor: color.surfaceRaised, borderRadius: radius.md, textAlignVertical: 'top',
  },
}));
