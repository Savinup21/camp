// Settings (§3.7), iOS-Settings style: an account header, then grouped rows — Pro, backup, training, appearance,
// reminders, about, and delete on its own. Single choices open the native iOS choice sheet; equipment (several
// at once) stays as chips. Every profile change rebuilds the plan from today; history stays.
import { getSport } from '../src/sports';
import { sportFill } from '../src/sports/tokens';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Alert, Linking, TextInput, View } from 'react-native';
import { track } from '../src/analytics/track';
import { useAuth } from '../src/auth/AuthProvider';
import { APP_NAME, DISCLAIMER, FEATURES, LINKS } from '../src/config';
import { getDb } from '../src/db/client';
import { kvDelete } from '../src/db/repos';
import { addDays, BODYWEIGHT_KG, startOfWeek, type Equipment } from '../src/engine';
import { sendFeedback } from '../src/lib/feedback';
import { localToday } from '../src/lib/ids';
import { REMINDER_TIMES, timeLabel } from '../src/lib/reminderPlan';
import { getReminderTime, requestReminderPermission, setReminderTime } from '../src/lib/reminders';
import { fromKg, toKg } from '../src/nutrition/day';
import { presentCodeSheet, restore } from '../src/purchases';
import { describePlan } from '../src/purchases/entitlement';
import { usePro } from '../src/purchases/ProProvider';
import { useApp } from '../src/state/AppData';
import { getSyncStatus } from '../src/sync/engine';
import { syncNow } from '../src/sync/runner';
import { describeSync, type SyncStatus } from '../src/sync/status';
import { Chip } from '../src/ui/controls';
import { EmptyState } from '../src/ui/EmptyState';
import { EMPTY } from '../src/ui/emptyCopy';
import { Icon } from '../src/ui/Icon';
import { AGE_BANDS, EQUIPMENT, EXPERIENCE, FULL_GYM, GOALS, REBUILD_NOTE, shortDate, SPLITS, sportName } from '../src/ui/labels';
import { openPaywall } from '../src/ui/Locked';
import { PaletteSummary } from '../src/ui/PalettePicker';
import { PRO, ProBadge, ProButton, ProSurface } from '../src/ui/pro';
import { choiceName } from '../src/ui/palettes';
import { safely } from '../src/ui/safely';
import { Screen } from '../src/ui/Screen';
import { chooseOne, Group, Row } from '../src/ui/SettingsList';
import { SignInButtons } from '../src/ui/SignInButtons';
import { T } from '../src/ui/Text';
import { color, paletteId, radius, space, themed } from '../src/ui/theme';

const fmtDate = (iso: string) => shortDate(iso.slice(0, 10));
const labelOf = <V,>(list: readonly { value: V; label: string }[], v: V): string => list.find((x) => x.value === v)?.label ?? '';

/** One number, saved when editing ends. Empty clears it. Out of range is refused, with a plain hint. */
function BodyWeight({ kg, units, onSave }: { kg: number | undefined; units: 'kg' | 'lb'; onSave: (kg: number | null) => void }) {
  const shown = kg === undefined ? '' : String(fromKg(kg, units));
  const [text, setText] = useState(shown);
  const [bad, setBad] = useState(false);
  useEffect(() => { setText(shown); }, [shown]);
  const commit = () => {
    const t = text.trim().replace(',', '.');
    if (t === '') { setBad(false); if (kg !== undefined) onSave(null); return; }
    const v = Number(t);
    const next = Number.isFinite(v) ? toKg(v, units) : NaN;
    if (!Number.isFinite(next) || next < BODYWEIGHT_KG.min || next > BODYWEIGHT_KG.max) { setBad(true); return; }
    setBad(false);
    if (next !== kg) onSave(next);
  };
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.inline}>
        <TextInput value={text} onChangeText={setText} onEndEditing={commit} onSubmitEditing={commit} keyboardType="decimal-pad"
          returnKeyType="done" placeholder="Not set" placeholderTextColor={color.textFaint} style={styles.weight}
          accessibilityLabel={`Body weight in ${units}`} />
        <T variant="callout" color={color.textMuted}>{units}</T>
      </View>
      {bad ? <T variant="footnote" color={color.warning}>Enter a weight between {fromKg(BODYWEIGHT_KG.min, units)} and {fromKg(BODYWEIGHT_KG.max, units)} {units}.</T> : null}
    </View>
  );
}

export default function Settings() {
  const { data, actions } = useApp();
  const auth = useAuth();
  const pro = usePro();
  const [sync, setSync] = useState<SyncStatus | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [reminder, setReminder] = useState<string | null | undefined>(undefined);

  const readSync = useCallback(async () => setSync(await getSyncStatus(await getDb())), []);
  useEffect(() => {
    void readSync();
    if (auth.userId) void syncNow().then(readSync);
  }, [auth.userId, readSync]);
  useEffect(() => { void getReminderTime().then(setReminder); }, []);

  const p = data.profile;
  if (!p) return null;
  const save = (next: typeof p) => safely('save that change', async () => {
    await actions.updateProfile(next);
    AccessibilityInfo.announceForAccessibility('Plan rebuilt from today.');
    return true;
  });
  const patch = (x: Partial<typeof p>) => save({ ...p, ...x });
  const hasEq = (e: Equipment) => p.equipment.includes(e);
  const syncLine = sync ? describeSync(sync, !!auth.userId) : null;

  const backUpNow = async () => {
    setBackingUp(true);
    await syncNow();
    await readSync();
    setBackingUp(false);
  };
  const doRestore = async () => {
    try {
      const info = await restore();
      await pro.refresh(info);
      if (info) track('restore_completed', { pro: !!info.entitlements.active.pro });
      Alert.alert(info ? 'Purchases restored' : 'Nothing to restore', info ? 'If you had Pro, it’s back.' : 'The App Store isn’t available right now.');
    } catch {
      Alert.alert('Couldn’t restore', 'Check your connection and try again.');
    }
  };
  const redeem = () => { void presentCodeSheet().then((ok) => { if (!ok) Alert.alert('Codes aren’t available right now', 'Try again in a moment.'); }); };
  const pick = async <V extends string>(title: string, options: readonly { value: V; label: string }[], current: V, apply: (v: V) => void) => {
    const v = await chooseOne(title, options, current);
    if (v !== null && v !== current) apply(v);
  };
  /** Settings → Sport: confirm first; a running camp is only ended if the athlete says so (all-sports Part 2). */
  const changeReminder = async () => {
    const t = await chooseOne('Lifting-day reminder', [{ value: 'off', label: 'Off' }, ...REMINDER_TIMES.map((x) => ({ value: x as string, label: timeLabel(x) }))], reminder ?? 'off');
    if (t === null) return;
    if (t === 'off') { await setReminderTime(null); setReminder(null); return; }
    const ok = await requestReminderPermission();
    track('reminder_permission', { granted: ok });
    if (!ok) {
      Alert.alert('Notifications are off', 'Turn on notifications for Camp in iPhone Settings to get reminders.', [
        { text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => { void Linking.openSettings(); } },
      ]);
      return;
    }
    await setReminderTime(t);
    setReminder(t);
  };
  const equipmentSummary = FULL_GYM.every(hasEq) ? 'Full gym' : p.equipment.every((e) => e === 'bodyweight') ? 'Bodyweight only' : `${p.equipment.filter((e) => e !== 'bodyweight').length} items`;
  const planSummary = `${p.liftingDaysPerWeek} days · ${p.sessionMinutes} min${p.split ? ` · ${labelOf(SPLITS, p.split)}` : ''}`;

  return (
    <Screen edges={['bottom']}>
      {FEATURES.PRO_UNLOCKED ? (
        <View style={styles.badge} accessibilityRole="text">
          <Icon name="hammer.fill" size={13} color={color.warning} />
          <T variant="footnote" color={color.warning} style={{ fontWeight: '600' }}>TestFlight — Pro unlocked</T>
        </View>
      ) : null}

      {/* Account header: who this is, whether it's backed up, and the plan they're on. */}
      <View style={styles.header} accessible accessibilityLabel={`${auth.userId ? `Signed in with ${auth.provider === 'google' ? 'Google' : 'Apple'}` : 'Not signed in'}. ${pro.pro ? 'Pro' : 'Free'}.`}>
        <View style={styles.avatar}>
          <Icon name={auth.userId ? 'person.fill' : 'person'} size={26} color={color.onAccent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="title3" numberOfLines={1}>{auth.userId ? (auth.email ?? 'Signed in') : 'Not signed in'}</T>
          <T variant="footnote" color={color.textMuted}>
            {auth.userId ? `${auth.provider === 'google' ? 'Google' : 'Apple'} · backed up` : 'Your training lives on this phone only'}
          </T>
        </View>
        {pro.pro ? <ProBadge size="md" /> : (
          <View style={styles.planTag}>
            <T variant="caption" color={color.textMuted} style={{ fontWeight: '700' }}>FREE</T>
          </View>
        )}
      </View>

      {!pro.pro ? (
        // The one upsell on this screen: gold, specific, one tap to the paywall.
        <ProSurface style={{ gap: space.md }}>
          <ProBadge size="md" label={`${APP_NAME} Pro`} />
          <T variant="title3">Every week built around your training</T>
          <T variant="callout" color={color.textMuted}>{sportFill('Ongoing adaptive scheduling, {block} blocks, long-term progression and detailed training insights.', p.sport)}</T>
          <ProButton label="See Pro" onPress={() => openPaywall('settings')} />
        </ProSurface>
      ) : null}

      <Group title={`${APP_NAME} Pro`} footer={describePlan(pro, fmtDate)}>
        {FEATURES.OFFER_CODES ? <Row icon="ticket.fill" tint={PRO.stops[1]} label="Redeem a code" onPress={redeem} /> : null}
        <Row icon="arrow.counterclockwise" tint={PRO.stops[1]} label="Restore purchases" onPress={() => { void doRestore(); }} />
        <Row icon="creditcard.fill" tint={PRO.stops[1]} label="Manage subscription" kind="link" onPress={() => { void Linking.openURL(LINKS.manageSubscriptions); }} />
      </Group>

      <Group title="Backup" footer={auth.userId ? undefined : 'Use the same one every time — Apple and Google sign-ins are separate accounts.'}>
        {auth.userId ? (
          syncLine?.tone === 'warn' ? (
            <Row label="Backup">
              <View accessibilityLiveRegion="polite" style={{ gap: space.xs }}>
                <EmptyState illustration="syncError" line={EMPTY.syncError.line} compact
                  action={{ label: EMPTY.syncError.action, onPress: () => { void backUpNow(); } }} />
                <T variant="caption" color={color.textFaint} center>{syncLine.text}</T>
              </View>
            </Row>
          ) : (
            <Row icon="checkmark.icloud.fill" tint={color.success} label={backingUp ? 'Backing up…' : 'Back up now'} value={syncLine?.text}
              onPress={() => { if (!backingUp) void backUpNow(); }} kind="plain" />
          )
        ) : auth.available ? (
          <Row label="Sign in to back up your training">
            <SignInButtons onSignedIn={() => { void readSync(); }} />
          </Row>
        ) : (
          <Row icon="iphone" tint={color.textMuted} label="Backup isn’t set up in this build" value="On this phone" />
        )}
        {auth.userId ? <Row icon="rectangle.portrait.and.arrow.right" tint={color.textMuted} label="Sign out" onPress={() => { void auth.signOut(); }} kind="plain" /> : null}
      </Group>

      <Group title="Your training" footer={REBUILD_NOTE}>
        <Row icon={getSport(p.sport).icon} label="Sport" value={sportName(p.sport)} onPress={() => router.push('/sport-pick')} />
        <Row icon="calendar" label="Usual training week" value={data.sport.length === 0 ? 'Not set' : `${data.sport.length} session${data.sport.length === 1 ? '' : 's'}`} onPress={() => router.push('/schedule')} />
        <Row icon="slider.horizontal.3" label="Lifting plan" value={planSummary} onPress={() => router.push('/plan-settings')} />
        <Row icon="target" label="Goal" value={labelOf(GOALS, p.goal ?? 'all_round')} onPress={() => { void pick('Goal', GOALS, p.goal ?? 'all_round', (goal) => { void patch({ goal }); }); }} />
        <Row icon="chart.bar.fill" label="Lifting experience" value={labelOf(EXPERIENCE, p.experience)} onPress={() => { void pick('Lifting experience', EXPERIENCE, p.experience, (experience) => { void patch({ experience }); }); }} />
        <Row icon="person.fill" label="Age" value={labelOf(AGE_BANDS, p.ageBand)} onPress={() => { void pick('Age', AGE_BANDS, p.ageBand, (ageBand) => { void patch({ ageBand }); }); }} />
      </Group>

      <Group title="Equipment">
        <Row icon="dumbbell.fill" label="What you can use" value={equipmentSummary}>
          <View style={styles.chips}>
            <Chip label="Full gym" tint={color.text} selected={FULL_GYM.every(hasEq)} onPress={() => { void patch({ equipment: FULL_GYM.every(hasEq) ? ['bodyweight'] : [...FULL_GYM] }); }} />
            <Chip label="Bodyweight only" tint={color.text} selected={p.equipment.every((e) => e === 'bodyweight')} onPress={() => { void patch({ equipment: ['bodyweight'] }); }} />
            {EQUIPMENT.map((e) => (
              <Chip key={e.value} label={e.label} selected={hasEq(e.value)}
                onPress={() => { void patch({ equipment: hasEq(e.value) ? p.equipment.filter((x) => x !== e.value) : [...p.equipment, e.value] }); }} />
            ))}
          </View>
        </Row>
      </Group>

      <Group title="Body and units" footer="Body weight is only used to show bodyweight exercises. It isn’t tracked over time.">
        <Row icon="scalemass.fill" tint={color.chartLine2} label="Body weight">
          <BodyWeight kg={p.bodyweightKg} units={p.units} onSave={(kg) => {
            const { bodyweightKg: _old, ...rest } = p;
            void save(kg === null ? rest : { ...rest, bodyweightKg: kg });
          }} />
        </Row>
        <Row icon="ruler.fill" tint={color.chartLine2} label="Weights in" value={p.units}
          onPress={() => { void pick('Weights in', [{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }] as const, p.units, (units) => { void patch({ units }); }); }} />
      </Group>

      <Group title="App" footer={reminder ? 'One nudge on days you lift. Nothing on rest days.' : undefined}>
        <Row icon="paintpalette.fill" label="Colours" value={choiceName(paletteId(), p.sport)} onPress={() => router.push('/appearance')}
          accessibilityHint="Opens the colour picker">
          <PaletteSummary id={paletteId()} sport={p.sport} />
        </Row>
        {reminder !== undefined ? (
          <Row icon="bell.fill" tint={color.warning} label="Reminders" value={reminder ? timeLabel(reminder) : 'Off'} onPress={() => { void changeReminder(); }} />
        ) : null}
      </Group>

      <Group title="About" footer={DISCLAIMER}>
        <Row icon="bubble.left.fill" tint={color.success} label="Send feedback" onPress={() => { void sendFeedback(pro.pro); }} />
        {LINKS.feedbackBoard ? (
          <Row icon="lightbulb.fill" tint={color.success} label="Request a feature / report a bug" kind="link"
            onPress={() => { void WebBrowser.openBrowserAsync(LINKS.feedbackBoard); }} />
        ) : null}
        <Row icon="envelope.fill" tint={color.success} label="Email support" kind="link" onPress={() => { void Linking.openURL(LINKS.support); }} />
        <Row icon="hand.raised.fill" tint={color.textMuted} label="Privacy policy" kind="link" onPress={() => { void WebBrowser.openBrowserAsync(LINKS.privacy); }} />
        <Row icon="doc.text.fill" tint={color.textMuted} label="Terms" kind="link" onPress={() => { void WebBrowser.openBrowserAsync(LINKS.terms); }} />
      </Group>

      <Group>
        <Row icon="trash.fill" destructive label="Delete account and data" onPress={() => router.push('/delete-account')} />
      </Group>

      {__DEV__ ? (
        <Group title="Developer">
          <Row icon="arrow.uturn.backward" tint={color.textMuted} label="Show weekly recap" kind="plain" onPress={() => Alert.alert('Show the weekly recap?', 'Moves your plan start back one week so Today shows last week’s recap. Your plan rebuilds and week 1 no longer counts as free. Dev builds only.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Show it', onPress: () => { void (async () => {
              const db = await getDb();
              await kvDelete(db, 'recap_dismissed_week');
              await kvDelete(db, 'recap_viewed_week');
              await patch({ planStartDate: addDays(startOfWeek(localToday()), -7) });
              router.navigate('/today');
            })(); } },
          ])} />
          <Row icon="arrow.counterclockwise.circle" tint={color.textMuted} label="Restart onboarding" kind="plain" onPress={() => Alert.alert('Restart onboarding?', 'Signs out and erases everything on this phone. Dev builds only.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Restart', style: 'destructive', onPress: () => { void (async () => { if (auth.userId) await auth.signOut(); await actions.deleteLocalData(); })(); } },
          ])} />
        </Group>
      ) : null}
    </Screen>
  );
}

const styles = themed(() => ({
  badge: { flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: color.warning },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.surface },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  planTag: { paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: color.surfaceRaised },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  weight: { minWidth: 110, minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.sm, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17 },
}));
