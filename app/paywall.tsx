// Paywall (App Store 3.1.2): price, period, trial terms, auto-renew disclosure, restore, terms + privacy.
// The athlete's actual next week sits behind the blur. Always dismissible; no fake timers, no pre-checked tricks.
import { BlurView } from 'expo-blur';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { track } from '../src/analytics/track';
import { LAUNCH_OFFER_END, LINKS, PRODUCTS } from '../src/config';
import { offerCta, offerTerms, showFoundingBanner } from '../src/purchases/offerCopy';
import { paywallHeadline, sessionWord } from '../src/ui/sportCopy';
import type { Sport } from '../src/engine/types';
import { addDays, startOfWeek } from '../src/engine';
import { localToday } from '../src/lib/ids';
import { buy, loadOptions, presentCodeSheet, restore, type PaywallOption } from '../src/purchases';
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
import { color, GUTTER, radius, space, themed, LINE } from '../src/ui/theme';
import { WeekView } from '../src/ui/WeekView';

/** Free vs Pro (spec §4). 'week1' = included in the free week only. */
type Cell = 'yes' | 'no' | 'week1';
const compare = (sport: Sport | null | undefined): { label: string; free: Cell }[] => [
  { label: `Lifting planned around your ${sessionWord(sport)}`, free: 'week1' },
  { label: 'Check-ins that adjust the session', free: 'week1' },
  { label: 'Fight-camp mode: strength → power → taper', free: 'no' },
  { label: 'Progression, deloads and lift charts', free: 'no' },
  { label: 'Fuel budget and photo food estimates', free: 'no' },
  { label: 'Logger, history and food logging', free: 'yes' },
];
const CELL_SAY: Record<Cell, string> = { yes: 'included', no: 'not included', week1: 'first week only' };

function CompareCell({ v }: { v: Cell }) {
  if (v === 'week1') return <T variant="caption" color={color.textMuted} style={styles.cellText}>Week 1</T>;
  return <Icon name={v === 'yes' ? 'checkmark' : 'minus'} size={14} color={v === 'yes' ? color.accent : color.textFaint} weight="bold" />;
}

function FreeVsPro({ sport }: { sport: Sport | null | undefined }) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.row}>
        <View style={{ flex: 1 }} />
        <T variant="caption" color={color.textMuted} style={styles.col}>Free</T>
        <T variant="caption" color={color.accent} style={[styles.col, { fontWeight: '600' }]}>Pro</T>
      </View>
      {compare(sport).map((r) => (
        <View key={r.label} style={styles.row} accessible accessibilityLabel={`${r.label}: Free, ${CELL_SAY[r.free]}; Pro, included`}>
          <T variant="subhead" style={{ flex: 1 }}>{r.label}</T>
          <View style={styles.col}><CompareCell v={r.free} /></View>
          <View style={styles.col}><CompareCell v="yes" /></View>
        </View>
      ))}
      <T variant="caption" color={color.textMuted}>Pain and red-day changes stay free, always.</T>
    </View>
  );
}

/** Blinkist-style: what happens when, so the trial never feels like a trap. Real reminder is Apple's own email + ours below. */
function TrialTimeline({ days, price }: { days: number; price: string }) {
  const steps = [
    { icon: 'lock.open.fill' as const, title: 'Today', text: 'Full access to every week of your plan.' },
    ...(days >= 3 ? [{ icon: 'bell.fill' as const, title: `Day ${days - 2}`, text: 'Apple sends you a reminder before the trial ends.' }] : []),
    { icon: 'star.fill' as const, title: `Day ${days}`, text: `Your trial ends and ${price} starts. Cancel any time before.` },
  ];
  return (
    <View style={{ gap: space.md }} accessibilityLabel="How the free trial works">
      {steps.map((s, i) => (
        <View key={s.title} style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ alignItems: 'center' }}>
            <View style={styles.dot}><Icon name={s.icon} size={12} color={color.bg} /></View>
            {i < steps.length - 1 ? <View style={styles.rail} /> : null}
          </View>
          <View style={{ flex: 1, gap: 2, paddingBottom: space.xs }}>
            <T variant="subhead" style={{ fontWeight: '600' }}>{s.title}</T>
            <T variant="footnote" color={color.textMuted}>{s.text}</T>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Short intro summary for the option row. */
function introShort(o: PaywallOption): string {
  if (o.intro?.kind === 'free_trial') return o.intro.label;
  if (o.intro?.kind === 'pay_up_front') return `${o.intro.priceString} for the ${o.intro.periodLabel}`;
  return '';
}

const TITLE: Record<string, string> = { [PRODUCTS.yearly]: 'Yearly', [PRODUCTS.monthly]: 'Monthly' };

export default function Paywall() {
  const { source = 'settings' } = useLocalSearchParams<{ source?: string }>();
  const { data } = useApp();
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

  const purchase = async () => {
    if (!option?.pkg) return;
    setBusy('buy');
    const res = await buy(option.pkg);
    setBusy(null);
    if (!res.ok) { if (!res.cancelled) Alert.alert('Purchase didn’t go through', res.message); return; }
    if (option.intro?.kind === 'free_trial') track('trial_started', { product: option.productId });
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

  const cta = !option ? (state === 'loading' ? 'Loading…' : 'Not available right now') : offerCta(option);
  const yearly = options.find((o) => o.productId === PRODUCTS.yearly);
  const founding = showFoundingBanner(yearly?.intro ?? null, LAUNCH_OFFER_END, new Date());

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
                <T variant="title">{paywallHeadline(data.profile?.sport)}</T>
                <T variant="callout" color={color.textMuted}>Week 1 is on us. Pro builds every week after it around your training, your check-ins and your fight.</T>
              </View>
              <FreeVsPro sport={data.profile?.sport} />
              {founding ? (
                <View style={styles.banner} accessibilityRole="text">
                  <Icon name="star.fill" size={14} color={color.bg} />
                  <T variant="subhead" style={{ color: color.bg, fontWeight: '600' }}>Founding price — ends Jan 7</T>
                </View>
              ) : null}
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
                    accessibilityLabel={`${TITLE[o.productId]}, ${o.priceString} per ${o.period}${o.intro ? `, ${introShort(o)}` : ''}`}
                    style={[styles.option, picked === o.productId ? styles.optionOn : null]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T variant="headline">{TITLE[o.productId]}</T>
                      <T variant="footnote" color={color.textMuted}>
                        {o.intro ? `${introShort(o)} · ` : ''}auto-renews
                      </T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T variant="headline" tabular>{o.priceString}</T>
                      <T variant="caption" color={color.textMuted}>{o.perMonth ? `${o.perMonth}/mo` : `per ${o.period}`}</T>
                    </View>
                  </Pressy>
                ))}
              </View>
              {option?.intro?.kind === 'free_trial' ? <TrialTimeline days={option.intro.days} price={`${option.priceString}/${option.period}`} /> : null}
              {option ? <T variant="caption" color={color.textMuted}>{offerTerms(option)}</T> : null}
            </>
          )}
        </ScrollView>
        <View style={styles.footer}>
          {pro.pro ? null : <Button label={cta} onPress={purchase} disabled={!option?.pkg} loading={busy === 'buy'} />}
          <Button label={pro.pro ? 'Done' : source === 'onboarding' ? 'Continue with the free week' : 'Not now'} kind="ghost" size="md" onPress={() => router.back()} />
          <View style={styles.links}>
            <Button label="Restore purchases" kind="ghost" size="md" onPress={doRestore} loading={busy === 'restore'} />
            <Button label="Have a code?" kind="ghost" size="md" onPress={() => { void presentCodeSheet().then((ok) => { if (!ok) Alert.alert('Codes aren’t available right now', 'Try again in a moment.'); }); }} />
            <Button label="Terms" kind="ghost" size="md" onPress={() => WebBrowser.openBrowserAsync(LINKS.terms)} />
            <Button label="Privacy" kind="ghost" size="md" onPress={() => WebBrowser.openBrowserAsync(LINKS.privacy)} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  bg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, padding: GUTTER, paddingTop: 120, opacity: 0.9 },
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: GUTTER - 8, paddingTop: space.sm },
  // Palette-aware (D30): the plan preview shows through, so fills are the palette's background at 80–85%.
  close: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: `${color.bg}CC`, borderWidth: LINE, borderColor: color.borderStrong },
  content: { paddingHorizontal: GUTTER, paddingBottom: space.xl, gap: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  col: { width: 52, alignItems: 'center', textAlign: 'center' },
  cellText: { textAlign: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: `${color.bg}D9`, borderWidth: LINE, borderColor: color.borderStrong },
  optionOn: { borderColor: color.accent, borderWidth: 2.5 },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.sm, gap: space.xs },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: color.accent },
  dot: { width: 24, height: 24, borderRadius: radius.sm, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  rail: { width: 2, flex: 1, minHeight: 16, backgroundColor: color.border, marginTop: 4 },
}));
