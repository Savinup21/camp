// Settings (§3.7): account + backup, Pro, every profile field, usual week, links, delete.
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Alert, Linking, TextInput, View } from 'react-native';
import { track } from '../src/analytics/track';
import { useAuth } from '../src/auth/AuthProvider';
import { APP_NAME, DISCLAIMER, FEATURES, LINKS } from '../src/config';
import { getDb } from '../src/db/client';
import { localToday } from '../src/lib/ids';
import { kvDelete } from '../src/db/repos';
import { sendFeedback } from '../src/lib/feedback';
import { REMINDER_TIMES, timeLabel } from '../src/lib/reminderPlan';
import { getReminderTime, requestReminderPermission, setReminderTime } from '../src/lib/reminders';
import { addDays, BODYWEIGHT_KG, startOfWeek, type Equipment } from '../src/engine';
import { fromKg, toKg } from '../src/nutrition/day';
import { presentCodeSheet, restore } from '../src/purchases';
import { describePlan } from '../src/purchases/entitlement';
import { usePro } from '../src/purchases/ProProvider';
import { useApp } from '../src/state/AppData';
import { getSyncStatus } from '../src/sync/engine';
import { syncNow } from '../src/sync/runner';
import { describeSync, type SyncStatus } from '../src/sync/status';
import { Button } from '../src/ui/Button';
import { Card, Chip, Pill, Segmented } from '../src/ui/controls';
import { Icon } from '../src/ui/Icon';
import { AGE_BANDS, EQUIPMENT, EXPERIENCE, FULL_GYM, GOALS, shortDate, SPLITS, SPORTS } from '../src/ui/labels';
import { openPaywall } from '../src/ui/Locked';
import { Pressy } from '../src/ui/Pressy';
import { safely } from '../src/ui/safely';
import { PaletteSummary } from '../src/ui/PalettePicker';
import { EmptyState } from '../src/ui/EmptyState';
import { EMPTY } from '../src/ui/emptyCopy';
import { Screen } from '../src/ui/Screen';
import { SignInButtons } from '../src/ui/SignInButtons';
import { T } from '../src/ui/Text';
import { color, paletteId, radius, space, themed } from '../src/ui/theme';
import { REBUILD_NOTE } from '../src/ui/labels';

function Reminders() {
  const [time, setTime] = useState<string | null | undefined>(undefined);
  useEffect(() => { void getReminderTime().then(setTime); }, []);
  if (time === undefined) return null;
  const change = async (t: string) => {
    if (t === 'off') { await setReminderTime(null); setTime(null); return; }
    const ok = await requestReminderPermission();
    track('reminder_permission', { granted: ok });
    if (!ok) {
      Alert.alert('Notifications are off', 'Turn on notifications for Camp in iPhone Settings to get reminders.', [
        { text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => { void Linking.openSettings(); } },
      ]);
      return;
    }
    await setReminderTime(t);
    setTime(t);
  };
  return (
    <>
      <T variant="footnote" color={color.textMuted}>One nudge on days you lift. Nothing on rest days.</T>
      <Segmented
        options={[{ value: 'off', label: 'Off' }, ...REMINDER_TIMES.map((t) => ({ value: t, label: timeLabel(t) }))]}
        value={time ?? 'off'} onChange={(v) => { void change(v); }} />
    </>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <T variant="eyebrow" color={color.textMuted} accessibilityRole="header">{title}</T>
      {note ? <T variant="footnote" color={color.textMuted}>{note}</T> : null}
      <Card style={{ gap: space.lg }}>{children}</Card>
    </View>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <View style={{ gap: space.sm }}><T variant="subhead">{label}</T>{children}</View>;
}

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
      <View style={styles.row}>
        <TextInput value={text} onChangeText={setText} onEndEditing={commit} onSubmitEditing={commit} keyboardType="decimal-pad"
          returnKeyType="done" placeholder="Not set" placeholderTextColor={color.textFaint} style={styles.weight}
          accessibilityLabel={`Body weight in ${units}`} />
        <T variant="callout" color={color.textMuted}>{units}</T>
      </View>
      {bad ? <T variant="footnote" color={color.warning}>Enter a weight between {fromKg(BODYWEIGHT_KG.min, units)} and {fromKg(BODYWEIGHT_KG.max, units)} {units}.</T> : null}
    </View>
  );
}

function LinkRow({ icon, label, onPress }: { icon: Parameters<typeof Icon>[0]['name']; label: string; onPress: () => void }) {
  return (
    <Pressy onPress={onPress} style={styles.linkRow} accessibilityRole="link" accessibilityLabel={label}>
      <Icon name={icon} size={18} color={color.textMuted} />
      <T variant="callout" style={{ flex: 1 }}>{label}</T>
      <Icon name="chevron.right" size={14} color={color.textFaint} />
    </Pressy>
  );
}

const fmtDate = (iso: string) => shortDate(iso.slice(0, 10));

export default function Settings() {
  const { data, actions } = useApp();
  const auth = useAuth();
  const pro = usePro();
  const [sync, setSync] = useState<SyncStatus | null>(null);
  const [backingUp, setBackingUp] = useState(false);

  const readSync = useCallback(async () => setSync(await getSyncStatus(await getDb())), []);
  useEffect(() => {
    void readSync();
    if (auth.userId) void syncNow().then(readSync);
  }, [auth.userId, readSync]);

  const p = data.profile;
  if (!p) return null;
  // Every profile change rebuilds the plan from today; history stays (planWeek / replaceFuturePlan).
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

  return (
    <Screen edges={['bottom']}>
      {FEATURES.PRO_UNLOCKED ? (
        <View style={styles.badge} accessibilityRole="text">
          <Icon name="hammer.fill" size={14} color={color.warning} />
          <T variant="footnote" color={color.warning} style={{ fontWeight: '600' }}>TestFlight — Pro unlocked</T>
        </View>
      ) : null}

      <Section title="Colours">
        <Pressy onPress={() => router.push('/colours')} accessibilityRole="button" accessibilityLabel="Change app colours" accessibilityHint="Opens the colour picker"
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 }}>
          <View style={{ flex: 1 }}><PaletteSummary id={paletteId()} /></View>
          <Icon name="chevron.right" size={14} color={color.textMuted} />
        </Pressy>
      </Section>

      <Section title="Account and backup">
        {auth.userId ? (
          <>
            <View style={{ gap: 2 }}>
              <T variant="callout">Signed in with {auth.provider === 'google' ? 'Google' : 'Apple'}</T>
              {auth.email ? <T variant="footnote" color={color.textMuted} selectable>{auth.email}</T> : null}
            </View>
            {syncLine?.tone === 'warn' ? (
              // Backup failed: reassure first (nothing is lost), then one way to retry. The detail stays underneath.
              <View accessibilityLiveRegion="polite" style={{ gap: space.xs }}>
                <EmptyState illustration="syncError" line={EMPTY.syncError.line} compact
                  action={{ label: EMPTY.syncError.action, onPress: () => { void backUpNow(); } }} />
                <T variant="caption" color={color.textFaint} center>{syncLine.text}</T>
              </View>
            ) : syncLine ? (
              <T variant="footnote" color={color.textMuted} accessibilityLiveRegion="polite">{syncLine.text}</T>
            ) : null}
            <View style={styles.row}>
              <Button label="Back up now" kind="secondary" size="md" icon="arrow.clockwise" onPress={backUpNow} loading={backingUp} style={{ flex: 1 }} />
              <Button label="Sign out" kind="ghost" size="md" onPress={() => auth.signOut()} style={{ flex: 1 }} />
            </View>
          </>
        ) : auth.available ? (
          <>
            <T variant="callout" color={color.textMuted}>Not backed up. Sign in to keep your training if you change phones or reinstall.</T>
            <SignInButtons onSignedIn={() => { void readSync(); }} />
            <T variant="footnote" color={color.textFaint}>Use the same one every time — Apple and Google sign-ins are separate accounts.</T>
          </>
        ) : (
          <T variant="callout" color={color.textMuted}>Backup isn’t set up in this build. Everything stays on this phone.</T>
        )}
      </Section>

      <Section title={`${APP_NAME} Pro`}>
        <View style={{ gap: 4 }}>
          <View style={styles.row}>
            <T variant="callout" style={{ flex: 1 }}>{describePlan(pro, fmtDate)}</T>
            {pro.pro ? <Pill label="Pro" tint={color.accent} /> : null}
          </View>
        </View>
        {!pro.pro ? <Button label="See Pro" size="md" onPress={() => openPaywall('settings')} /> : null}
        <Button label="Have a code?" kind="ghost" size="md" onPress={() => { void presentCodeSheet().then((ok) => { if (!ok) Alert.alert('Codes aren’t available right now', 'Try again in a moment.'); }); }} />
        <View style={{ gap: space.sm }}>
          <Button label="Restore purchases" kind="secondary" size="md" onPress={doRestore} />
          <Button label="Manage subscription" kind="secondary" size="md" onPress={() => Linking.openURL(LINKS.manageSubscriptions)} />
        </View>
      </Section>

      <Section title="Your training" note={REBUILD_NOTE}>
        <Field label="Sport">
          <View style={styles.chips}>
            {SPORTS.map((s) => <Chip key={s.value} label={s.label} selected={p.sport === s.value} onPress={() => patch({ sport: s.value })} />)}
          </View>
        </Field>
        <Field label="Lifting experience">
          <Segmented options={EXPERIENCE.map((e) => ({ value: e.value, label: e.short }))} value={p.experience} onChange={(experience) => patch({ experience })} />
        </Field>
        <Field label="Age">
          <Segmented options={AGE_BANDS} value={p.ageBand} onChange={(ageBand) => patch({ ageBand })} />
        </Field>
        <Field label="Goal">
          <View style={styles.chips}>
            {GOALS.map((g) => <Chip key={g.value} label={g.label} selected={(p.goal ?? 'all_round') === g.value} onPress={() => patch({ goal: g.value })} />)}
          </View>
        </Field>
        <LinkRow icon="slider.horizontal.3" label={`Your plan — ${p.liftingDaysPerWeek} days · ${p.sessionMinutes} min · ${p.split ? SPLITS.find((sp) => sp.value === p.split)?.label : 'recommended split'}`} onPress={() => router.push('/plan-settings')} />
        <Field label="Equipment">
          <View style={styles.chips}>
            <Chip label="Full gym" tint={color.text} selected={FULL_GYM.every(hasEq)} onPress={() => patch({ equipment: FULL_GYM.every(hasEq) ? ['bodyweight'] : [...FULL_GYM] })} />
            <Chip label="Bodyweight only" tint={color.text} selected={p.equipment.every((e) => e === 'bodyweight')} onPress={() => patch({ equipment: ['bodyweight'] })} />
            {EQUIPMENT.map((e) => (
              <Chip key={e.value} label={e.label} selected={hasEq(e.value)}
                onPress={() => patch({ equipment: hasEq(e.value) ? p.equipment.filter((x) => x !== e.value) : [...p.equipment, e.value] })} />
            ))}
          </View>
        </Field>
        <Field label="Body weight">
          <BodyWeight kg={p.bodyweightKg} units={p.units} onSave={(kg) => {
            const { bodyweightKg: _old, ...rest } = p;
            void save(kg === null ? rest : { ...rest, bodyweightKg: kg });
          }} />
          <T variant="footnote" color={color.textMuted}>Only used to size your nutrition ranges. Not tracked over time.</T>
        </Field>
        <Field label="Weights in">
          <Segmented options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }] as const} value={p.units} onChange={(units) => patch({ units })} />
        </Field>
      </Section>

      <Section title="Reminders">
        <Reminders />
      </Section>

      <Section title="Your weekly training days">
        <T variant="footnote" color={color.textMuted}>
          {data.sport.length === 0 ? 'No training days set.' : `${data.sport.length} session${data.sport.length === 1 ? '' : 's'} a week.`} For one week only, use the Week tab.
        </T>
        <LinkRow icon="calendar" label="Change my usual week" onPress={() => router.push('/schedule')} />
      </Section>

      <Section title="About">
        <T variant="footnote" color={color.textMuted}>{DISCLAIMER}</T>
        <View style={{ gap: 0 }}>
          <LinkRow icon="hand.raised" label="Privacy policy" onPress={() => WebBrowser.openBrowserAsync(LINKS.privacy)} />
          <LinkRow icon="doc.text" label="Terms" onPress={() => WebBrowser.openBrowserAsync(LINKS.terms)} />
          <LinkRow icon="bubble.left" label="Send feedback" onPress={() => { void sendFeedback(pro.pro); }} />
          <LinkRow icon="envelope" label="Email support" onPress={() => Linking.openURL(LINKS.support)} />
        </View>
      </Section>

      <Button label="Delete account and data" kind="danger" size="md" onPress={() => router.push('/delete-account')} />
      {__DEV__ ? (
        <Button label="Show weekly recap (dev)" kind="ghost" size="md" onPress={() => Alert.alert('Show the weekly recap?', 'Moves your plan start back one week so Today shows last week’s recap. Your plan rebuilds and week 1 no longer counts as free. Dev builds only.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Show it', onPress: () => { void (async () => {
            const db = await getDb();
            await kvDelete(db, 'recap_dismissed_week');
            await kvDelete(db, 'recap_viewed_week');
            await patch({ planStartDate: addDays(startOfWeek(localToday()), -7) });
            router.navigate('/today');
          })(); } },
        ])} />
      ) : null}
      {__DEV__ ? (
        <Button label="Restart onboarding (dev)" kind="ghost" size="md" onPress={() => Alert.alert('Restart onboarding?', 'Signs out and erases everything on this phone. Dev builds only.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Restart', style: 'destructive', onPress: () => { void (async () => { if (auth.userId) await auth.signOut(); await actions.deleteLocalData(); })(); } },
        ])} />
      ) : null}
    </Screen>
  );
}

const styles = themed(() => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: color.warning },
  weight: { minWidth: 110, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised, color: color.text, fontSize: 17 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
}));
