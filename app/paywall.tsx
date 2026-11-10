// Paywall (App Store 3.1.2): price, period, trial terms, auto-renew disclosure, restore, terms + privacy.
// The athlete's actual next week sits behind the blur. Always dismissible; no fake timers, no pre-checked tricks.
import * as AppleAuthentication from 'expo-apple-authentication';
import { BlurView } from 'expo-blur';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { track } from '../src/analytics/track';
import { useAuth } from '../src/auth/AuthProvider';
import { LINKS, PRODUCTS } from '../src/config';
import { addDays, startOfWeek } from '../src/engine';
import { localToday } from '../src/lib/ids';
import { buy, loadOptions, restore, type PaywallOption } from '../src/purchases';
import { describePlan } from '../src/purchases/entitlement';
import { usePro } from '../src/purchases/ProProvider';
import { shortDate } from '../src/ui/labels';
import { useApp } from '../src/state/AppData';
import { planWeek } from '../src/state/plan';
import { Button } from '../src/ui/Button';
import { haptic } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { Pressy } from '../src/ui/Pressy';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space } from '../src/ui/theme';
import { WeekView } from '../src/ui/WeekView';

const PERKS = [
  'Every week planned around your sparring',
  'Check-ins that adjust the session, not just log it',
  'Fight-camp mode: strength → power → taper to your date',
  'Fuel budget sized to your training — more on hard days',
  'Photo food estimates, nutrition goals, progress charts',
];

function terms(o: PaywallOption): string {
  if (o.productId === PRODUCTS.fightPass) {
    return `One-time purchase of ${o.priceString} for 12 weeks of Pro. Does not renew. Requires Sign in with Apple so your pass can be restored.`;
  }
  const trial = o.trial ? `${o.trial}, then ${o.priceString}/${o.period}. Cancel at least 24 hours before the trial ends and you won’t be charged. ` : `${o.priceString}/${o.period}. `;
  return `${trial}Renews automatically every ${o.period} until cancelled at least 24 hours before the end of the current period. Payment is charged to your Apple ID. Manage or cancel any time in Settings › Apple ID › Subscriptions.`;
}

const TITLE: Record<string, string> = { [PRODUCTS.yearly]: 'Yearly', [PRODUCTS.monthly]: 'Monthly', [PRODUCTS.fightPass]: 'Fight Pass' };

export default function Paywall() {
  const { source = 'settings' } = useLocalSearchParams<{ source?: string }>();
  const { data } = useApp();
  const auth = useAuth();
  const pro = usePro();
  const [options, setOptions] = useState<PaywallOption[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [picked, setPicked] = useState<string>(PRODUCTS.yearly);
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);

  useEffect(() => { track('paywall_viewed', { source }); }, [source]);
  const load = () => {
    setState('loading');
    void loadOptions().then((r) => { setOptions(r.options); setState(r.live ? 'ready' : 'unavailable'); });
  };
  useEffect(load, []);

  const preview = useMemo(() => {
    if (!data.profile) return null;
    const ws = addDays(startOfWeek(data.profile.planStartDate > localToday() ? data.profile.planStartDate : localToday()), 7);
    return { ws, week: planWeek(data, ws) };
  }, [data]);

  const option = options.find((o) => o.productId === picked);
  const needsSignIn = picked === PRODUCTS.fightPass && !auth.userId;

  const purchase = async () => {
    if (!option?.pkg) return;
    if (needsSignIn) {
      const r = await auth.signIn();
      if (!r.ok) { if (r.error) Alert.alert('Sign-in didn’t work', r.error); return; }
    }
    setBusy('buy');
    const res = await buy(option.pkg);
    setBusy(null);
    if (!res.ok) { if (!res.cancelled) Alert.alert('Purchase didn’t go through', res.message); return; }
    if (option.trial) track('trial_started', { product: option.productId });
    track('purchase_completed', { product: option.productId });
    await pro.refresh(res.info);
    haptic.success();
    router.back();
  };

  const doRestore = async () => {
    setBusy('restore');
    try {
      const info = await restore();
      await pro.refresh(info);
      setBusy(null);
      if (info) track('restore_completed', { pro: !!info.entitlements.active.pro });
      Alert.alert(info ? 'Purchases restored' : 'Nothing to restore', info ? 'If you had Pro, it’s back.' : 'The App Store isn’t available right now.');
    } catch {
      setBusy(null);
      Alert.alert('Couldn’t restore', 'Check your connection and try again.');
    }
  };

  const cta = !option ? (state === 'loading' ? 'Loading…' : 'Not available right now') : needsSignIn ? 'Sign-in isn’t available in this build'
    : option.trial ? `Start ${option.trial}` : option.renews ? `Subscribe · ${option.priceString}/${option.period}` : `Buy 12 weeks · ${option.priceString}`;

  return (
    <View style={styles.root}>
      {preview?.week && data.profile ? (
        <View style={styles.bg} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <WeekView weekStart={preview.ws} sessions={preview.week.sessions} sport={preview.week.sport} profile={data.profile} today={localToday()} />
        </View>
      ) : null}
      <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={styles.top}>
          <Pressy onPress={() => router.back()} accessibilityLabel="Close" style={styles.close}>
            <Icon name="xmark" size={16} color={color.text} />
          </Pressy>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          {pro.pro ? (
            <View style={{ gap: space.md }}>
              <T variant="title">You’re Pro</T>
              <T variant="callout" color={color.textMuted}>
                {describePlan(pro, (iso) => shortDate(iso.slice(0, 10)))}
              </T>
            </View>
          ) : (
            <>
              <View style={{ gap: space.sm }}>
                <T variant="title">Your plan keeps going</T>
                <T variant="callout" color={color.textMuted}>Week 1 is on us. Pro builds every week after it around your training, your check-ins and your fight.</T>
              </View>
              <View style={{ gap: space.sm }}>
                {PERKS.map((p) => (
                  <View key={p} style={styles.perk}>
                    <Icon name="checkmark" size={14} color={color.accent} weight="bold" />
                    <T variant="subhead" style={{ flex: 1 }}>{p}</T>
                  </View>
                ))}
              </View>
              <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
                {state === 'loading' ? <ActivityIndicator color={color.textMuted} style={{ paddingVertical: space.xl }} /> : null}
                {state === 'unavailable' ? (
                  <View style={{ gap: space.sm, alignItems: 'center', paddingVertical: space.lg }}>
                    <T variant="callout" color={color.textMuted} center>Prices can’t load right now. Check your connection and try again.</T>
                    <Button label="Try again" kind="secondary" size="md" onPress={load} />
                  </View>
                ) : null}
                {options.map((o) => (
                  <Pressy key={o.productId} onPress={() => { haptic.select(); setPicked(o.productId); }}
                    accessibilityRole="radio" accessibilityState={{ selected: picked === o.productId }}
                    accessibilityLabel={`${TITLE[o.productId]}, ${o.priceString} per ${o.period}${o.trial ? `, ${o.trial}` : ''}`}
                    style={[styles.option, picked === o.productId ? styles.optionOn : null]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T variant="headline">{TITLE[o.productId]}</T>
                      <T variant="footnote" color={color.textMuted}>
                        {o.trial ? `${o.trial} · ` : ''}{o.renews ? 'auto-renews' : 'one-time, doesn’t renew'}
                      </T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T variant="headline" tabular>{o.priceString}</T>
                      <T variant="caption" color={color.textMuted}>{o.perMonth ? `${o.perMonth}/mo` : `per ${o.period}`}</T>
                    </View>
                  </Pressy>
                ))}
              </View>
              {option ? <T variant="caption" color={color.textMuted}>{terms(option)}</T> : null}
            </>
          )}
        </ScrollView>
        <View style={styles.footer}>
          {pro.pro ? null : needsSignIn && auth.available ? (
            <>
              <T variant="footnote" color={color.textMuted} center>Sign in first so your Fight Pass can be restored.</T>
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                cornerRadius={radius.md}
                style={styles.apple}
                onPress={purchase}
              />
            </>
          ) : (
            <Button label={cta} onPress={purchase} disabled={!option?.pkg || needsSignIn} loading={busy === 'buy'} />
          )}
          <Button label={pro.pro ? 'Done' : 'Not now'} kind="ghost" size="md" onPress={() => router.back()} />
          <View style={styles.links}>
            <Button label="Restore purchases" kind="ghost" size="md" onPress={doRestore} loading={busy === 'restore'} />
            <Button label="Terms" kind="ghost" size="md" onPress={() => WebBrowser.openBrowserAsync(LINKS.terms)} />
            <Button label="Privacy" kind="ghost" size="md" onPress={() => WebBrowser.openBrowserAsync(LINKS.privacy)} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  bg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, padding: GUTTER, paddingTop: 120, opacity: 0.9 },
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: GUTTER - 8, paddingTop: space.sm },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  content: { paddingHorizontal: GUTTER, paddingBottom: space.xl, gap: space.xl },
  perk: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: 'rgba(21,21,24,0.85)', borderWidth: 1.5, borderColor: color.border },
  optionOn: { borderColor: color.accent },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.sm, gap: space.xs },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
  apple: { height: 56, width: '100%' },
});
