// Paywall (App Store 3.1.2): price, period, trial terms, auto-renew disclosure, restore, terms + privacy.
// Always dismissible; no fake timers, no pre-checked tricks, no invented savings (the tag is computed from store prices).
// Look: Style B like the rest of the app — outlined cards, sharp corners, eyebrow labels, bold caps primary button.
// Layout borrows proven patterns: a personal plan preview up top (their real next week), one Free-vs-Pro card,
// stacked plan cards with a radio and a tag riding the border, one sticky CTA, and a single quiet row of links.
import { sportFill } from '../src/sports/tokens';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { track } from '../src/analytics/track';
import { FEATURES, LINKS, PRODUCTS } from '../src/config';
import { addDays, startOfWeek, type PlannedSession, type SportSession } from '../src/engine';
import type { Sport } from '../src/engine/types';
import { localToday } from '../src/lib/ids';
import { buy, loadOptions, presentCodeSheet, restore, type PaywallOption } from '../src/purchases';
import { describePlan } from '../src/purchases/entitlement';
import { mustSignInToBuy, offerCta, offerTerms, savingsLabel, SIGN_IN_TO_BUY_LINE, TRUST_LINE } from '../src/purchases/offerCopy';
import { useAuth } from '../src/auth/AuthProvider';
import { SignInButtons } from '../src/ui/SignInButtons';
import { usePro } from '../src/purchases/ProProvider';
import { useApp } from '../src/state/AppData';
import { planWeek } from '../src/state/plan';
import { Button } from '../src/ui/Button';
import { PRO, ProBadge, ProButton } from '../src/ui/pro';
import { Card, Radio } from '../src/ui/controls';
import { haptics } from '../src/ui/haptics';
import { Icon } from '../src/ui/Icon';
import { DAY_LETTER, shortDate } from '../src/ui/labels';
import { Pressy } from '../src/ui/Pressy';
import { sessionWord } from '../src/ui/sportCopy';
import { T } from '../src/ui/Text';
import { color, GUTTER, kindColor, kindLabel, LINE, onTint, radius, space, TAP, themed } from '../src/ui/theme';

/** Camp 2.0 §10: the three recurring benefits Pro sells. */
export const PRO_BENEFITS = [
  { icon: 'calendar.badge.clock' as const, title: 'Ongoing adaptive scheduling', text: 'Every week replanned around your changing sport schedule and check-ins.' },
  { icon: 'chart.line.uptrend.xyaxis' as const, title: 'Long-term progression', text: 'Progression, deloads and training blocks toward your next competition.' },
  { icon: 'sparkles' as const, title: 'Advanced training insights', text: 'Full progression charts, historical comparisons and longer-term trends.' },
];

/** Free vs Pro (Camp 2.0 §10.2–10.3). Safety changes are never gated. */
type Cell = 'yes' | 'no';
const compare = (sport: Sport | null | undefined): { label: string; free: Cell }[] => [
  { label: `This week planned around your ${sessionWord(sport)}`, free: 'yes' },
  { label: 'Logging, custom workouts and basic history', free: 'yes' },
  { label: 'Check-ins and safety changes', free: 'yes' },
  { label: 'Weeks ahead, replanned automatically', free: 'no' },
  { label: 'Fine-tuning when readiness dips', free: 'no' },
  { label: sportFill('{Block} blocks: strength → power → taper', sport), free: 'no' },
  { label: 'Full progression charts and insights', free: 'no' },
];
const CELL_SAY: Record<Cell, string> = { yes: 'included', no: 'not included' };
const TITLE: Record<string, string> = { [PRODUCTS.yearly]: 'Yearly', [PRODUCTS.monthly]: 'Monthly' };

function introShort(o: PaywallOption): string {
  if (o.intro?.kind === 'free_trial') return o.intro.label;
  if (o.intro?.kind === 'pay_up_front') return `${o.intro.priceString} for the ${o.intro.periodLabel}`;
  return '';
}

// ---------- pieces ----------

/** Their real next week, locked: the one thing only Camp can show here. */
function NextWeek({ weekStart, sessions, sport }: { weekStart: string; sessions: PlannedSession[]; sport: SportSession[] }) {
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => {
    const date = addDays(weekStart, d);
    return { d, lift: sessions.find((s) => s.date === date), hard: sport.some((s) => s.weekday === d && s.intensity === 'hard') };
  });
  const lifts = days.filter((x) => x.lift).length;
  const hard = days.filter((x) => x.hard).length;
  const summary = `${lifts} lifting day${lifts === 1 ? '' : 's'} placed around ${hard} hard day${hard === 1 ? '' : 's'}`;
  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.cardHead}>
        <T variant="eyebrow" color={color.textMuted}>Week of {shortDate(weekStart)}</T>
        <ProBadge icon="lock.fill" />
      </View>
      <View style={styles.strip} accessible accessibilityLabel={`Your week of ${shortDate(weekStart)}: ${summary}. Unlocks with Pro.`}>
        {days.map(({ d, lift, hard: isHard }) => (
          <View key={d} style={styles.day}>
            <T variant="caption" color={color.textMuted} maxFontSizeMultiplier={1.4}>{DAY_LETTER[d]}</T>
            <View style={[styles.block, lift ? { backgroundColor: kindColor[lift.kind], borderColor: kindColor[lift.kind] } : null]}>
              {lift ? <T variant="caption" color={onTint(kindColor[lift.kind])} style={styles.blockText} maxFontSizeMultiplier={1.2} numberOfLines={1}>
                {kindLabel[lift.kind].slice(0, 3)}
              </T> : null}
            </View>
            <View style={[styles.hardDot, isHard ? { backgroundColor: color.danger } : null]} />
          </View>
        ))}
      </View>
      <View style={styles.legendRow}>
        <View style={[styles.hardDot, { backgroundColor: color.danger }]} />
        <T variant="footnote" color={color.textMuted} style={{ flex: 1 }}>{summary}</T>
      </View>
    </Card>
  );
}

function CompareCell({ v }: { v: Cell }) {
  return <Icon name={v === 'yes' ? 'checkmark' : 'minus'} size={14} color={v === 'yes' ? color.accent : color.textFaint} weight="bold" />;
}

function FreeVsPro({ sport }: { sport: Sport | null | undefined }) {
  return (
    <Card style={{ paddingVertical: space.sm, gap: 0 }}>
      <View style={styles.row}>
        <T variant="eyebrow" color={color.textMuted} style={{ flex: 1 }}>What you get</T>
        <T variant="eyebrow" color={color.textMuted} style={styles.col}>Free</T>
        <T variant="eyebrow" color={PRO.text} style={styles.col}>Pro</T>
      </View>
      {compare(sport).map((r) => (
        <View key={r.label} style={[styles.row, styles.divided]} accessible accessibilityLabel={`${r.label}: Free, ${CELL_SAY[r.free]}; Pro, included`}>
          <T variant="subhead" style={{ flex: 1 }}>{r.label}</T>
          <View style={styles.col}><CompareCell v={r.free} /></View>
          <View style={styles.col}><CompareCell v="yes" /></View>
        </View>
      ))}
      <View style={[styles.divided, { paddingVertical: space.md }]}>
        <T variant="footnote" color={color.textMuted}>Safety changes for pain and low readiness are free, always.</T>
      </View>
    </Card>
  );
}

function PlanCard({ o, on, tag, onPress }: { o: PaywallOption; on: boolean; tag: string | null; onPress: () => void }) {
  const sub = o.intro ? `${introShort(o)}, then ${o.priceString}/${o.period}` : `Billed ${o.period === 'year' ? 'yearly' : 'monthly'}`;
  return (
    <Pressy onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}
      accessibilityLabel={`${TITLE[o.productId]}, ${o.priceString} per ${o.period}${o.intro ? `, ${introShort(o)}` : ''}${tag ? `, ${tag}` : ''}`}
      style={[styles.option, on ? styles.optionOn : null, tag ? { marginTop: space.sm } : null]} scaleTo={0.98}>
      {tag ? (
        <View style={[styles.optionTag, on ? styles.optionTagOn : null]}>
          <T variant="caption" color={on ? color.onAccent : color.text} style={styles.tagText} maxFontSizeMultiplier={1.3}>{tag}</T>
        </View>
      ) : null}
      <Radio on={on} />
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="headline">{TITLE[o.productId]}</T>
        <T variant="footnote" color={color.textMuted}>{sub}</T>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <T variant="headline" tabular>{o.priceString}</T>
        <T variant="caption" color={color.textMuted} tabular>{o.perMonth ? `${o.perMonth}/mo` : `per ${o.period}`}</T>
      </View>
    </Pressy>
  );
}

/** Blinkist-style: what happens when, so the trial never feels like a trap. */
function TrialTimeline({ days, price }: { days: number; price: string }) {
  const steps = [
    { icon: 'lock.open.fill' as const, title: 'Today', text: 'Every week of your plan unlocks.' },
    ...(days >= 3 ? [{ icon: 'bell.fill' as const, title: `Day ${days - 2}`, text: 'Apple sends a reminder before the trial ends.' }] : []),
    { icon: 'star.fill' as const, title: `Day ${days}`, text: `${price} starts. Cancel any time before.` },
  ];
  return (
    <Card style={{ gap: space.md }}>
      <T variant="eyebrow" color={color.textMuted} accessibilityRole="header">How the free trial works</T>
      {steps.map((s, i) => (
        <View key={s.title} style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ alignItems: 'center' }}>
            <View style={[styles.stepDot, i === 0 ? { backgroundColor: color.accent, borderColor: color.accent } : null]}>
              <Icon name={s.icon} size={12} color={i === 0 ? color.onAccent : color.accent} />
            </View>
            {i < steps.length - 1 ? <View style={styles.rail} /> : null}
          </View>
          <View style={{ flex: 1, gap: 2, paddingBottom: space.xs }}>
            <T variant="subhead" style={{ fontWeight: '600' }}>{s.title}</T>
            <T variant="footnote" color={color.textMuted}>{s.text}</T>
          </View>
        </View>
      ))}
    </Card>
  );
}

function LinkText({ label, onPress, busy }: { label: string; onPress: () => void; busy?: boolean }) {
  return (
    <Pressy onPress={onPress} accessibilityRole="link" accessibilityLabel={label} disabled={busy} style={styles.link}>
      {busy ? <ActivityIndicator size="small" color={color.textMuted} /> : <T variant="footnote" color={color.textMuted} style={styles.linkText}>{label}</T>}
    </Pressy>
  );
}

// ---------- screen ----------

export default function Paywall() {
  const { source = 'settings' } = useLocalSearchParams<{ source?: string }>();
  const { data } = useApp();
  const pro = usePro();
  const auth = useAuth();
  const signInFirst = mustSignInToBuy({ gate: FEATURES.SIGN_IN_TO_SUBSCRIBE, signInAvailable: auth.available, userId: auth.userId });
  const [options, setOptions] = useState<PaywallOption[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [picked, setPicked] = useState<string>(PRODUCTS.yearly);
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);

  // Part 10e: `placement` names where the paywall was opened; `source` stays for the existing views. `sport` is added by track().
  useEffect(() => { track('paywall_viewed', { source, placement: source }); }, [source]);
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
  const yearly = options.find((o) => o.productId === PRODUCTS.yearly);
  const monthly = options.find((o) => o.productId === PRODUCTS.monthly);
  const save = savingsLabel(yearly?.price, monthly?.price);
  const yearlyTag = save ? `Best value · ${save}` : null;

  const purchase = async () => {
    if (!option?.pkg || signInFirst) return;
    setBusy('buy');
    const res = await buy(option.pkg);
    setBusy(null);
    if (!res.ok) { if (!res.cancelled) Alert.alert('Purchase didn’t go through', res.message); return; }
    if (option.intro?.kind === 'free_trial') track('trial_started', { product: option.productId, placement: source });
    track('purchase_completed', { product: option.productId, placement: source });
    await pro.refresh(res.info);
    haptics.success();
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
  const redeem = () => { void presentCodeSheet().then((ok) => { if (!ok) Alert.alert('Codes aren’t available right now', 'Try again in a moment.'); }); };

  const cta = !option ? (state === 'loading' ? 'Loading…' : 'Not available right now') : offerCta(option);
  const dismissLabel = pro.pro ? 'Done' : 'Or continue with Camp Free';

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressy onPress={() => router.back()} accessibilityLabel="Close" style={styles.close}>
          <Icon name="xmark" size={14} color={color.textMuted} weight="bold" />
        </Pressy>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {pro.pro ? (
          <>
            <View style={styles.hero}>
              <ProBadge size="md" label="Camp Pro" icon="checkmark.seal.fill" />
              <T variant="largeTitle">You’re Pro</T>
              <T variant="callout" color={color.textMuted}>{describePlan(pro, (iso) => shortDate(iso.slice(0, 10)))}</T>
            </View>
            <Card style={{ gap: space.md }}>
              <T variant="eyebrow" color={color.textMuted}>Included</T>
              {compare(data.profile?.sport).map((r) => (
                <View key={r.label} style={styles.included}>
                  <Icon name="checkmark" size={14} color={color.accent} weight="bold" />
                  <T variant="subhead" style={{ flex: 1 }}>{r.label}</T>
                </View>
              ))}
            </Card>
          </>
        ) : (
          <>
            <View style={styles.hero}>
              <ProBadge size="md" label="Camp Pro" />
              <T variant="largeTitle">Your training. Continuously coordinated.</T>
              <T variant="callout" color={color.textMuted}>Go beyond tracking workouts. Let Camp organize your strength training around your changing sport schedule.</T>
            </View>

            <View style={{ gap: space.md }}>
              {PRO_BENEFITS.map((b) => (
                <View key={b.title} style={styles.benefit}>
                  <Icon name={b.icon} size={18} color={color.accent} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="headline">{b.title}</T>
                    <T variant="footnote" color={color.textMuted}>{b.text}</T>
                  </View>
                </View>
              ))}
            </View>

            {preview?.week ? <NextWeek weekStart={preview.ws} sessions={preview.week.sessions} sport={preview.week.sport} /> : null}

            <FreeVsPro sport={data.profile?.sport} />

            <View style={{ gap: space.md }} accessibilityRole="radiogroup">
              <T variant="eyebrow" color={color.textMuted} accessibilityRole="header">Choose your plan</T>
              {state === 'loading' ? <ActivityIndicator color={color.textMuted} style={{ paddingVertical: space.xl }} /> : null}
              {state === 'unavailable' ? (
                <Card style={{ gap: space.md, alignItems: 'center' }}>
                  <Icon name="wifi.exclamationmark" size={22} color={color.textMuted} />
                  <T variant="callout" color={color.textMuted} center>Prices can’t load right now. Check your connection and try again.</T>
                  <Button label="Try again" kind="secondary" size="md" onPress={load} />
                </Card>
              ) : null}
              {options.map((o) => (
                <PlanCard key={o.productId} o={o} on={picked === o.productId}
                  tag={o.productId === PRODUCTS.yearly ? yearlyTag : null}
                  onPress={() => { haptics.select(); if (o.productId !== picked) track('plan_selected', { product: o.productId, placement: source }); setPicked(o.productId); }} />
              ))}
            </View>

            {option?.intro?.kind === 'free_trial' ? <TrialTimeline days={option.intro.days} price={`${option.priceString}/${option.period}`} /> : null}
            {option ? <T variant="caption" color={color.textFaint}>{offerTerms(option)}</T> : null}
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {pro.pro ? null : (
          <>
            {signInFirst ? (
              <>
                <T variant="footnote" color={color.textMuted} center>{SIGN_IN_TO_BUY_LINE}</T>
                <SignInButtons verb="continue" />
              </>
            ) : (
              <ProButton label={cta} onPress={purchase} disabled={!option?.pkg} loading={busy === 'buy'} icon={null} />
            )}
            <T variant="caption" color={color.textMuted} center>{TRUST_LINE}</T>
          </>
        )}
        <Button label={dismissLabel} kind="ghost" size="md" onPress={() => router.back()} />
        <View style={styles.links}>
          <LinkText label="Restore" onPress={doRestore} busy={busy === 'restore'} />
          <T variant="footnote" color={color.textFaint} importantForAccessibility="no" accessibilityElementsHidden>·</T>
          {FEATURES.OFFER_CODES ? (
            <>
              <LinkText label="Redeem code" onPress={redeem} />
              <T variant="footnote" color={color.textFaint} importantForAccessibility="no" accessibilityElementsHidden>·</T>
            </>
          ) : null}
          <LinkText label="Terms" onPress={() => WebBrowser.openBrowserAsync(LINKS.terms)} />
          <T variant="footnote" color={color.textFaint} importantForAccessibility="no" accessibilityElementsHidden>·</T>
          <LinkText label="Privacy" onPress={() => WebBrowser.openBrowserAsync(LINKS.privacy)} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: GUTTER - 6, paddingTop: space.xs },
  close: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', borderWidth: LINE, borderColor: color.borderStrong },
  content: { paddingHorizontal: GUTTER, paddingTop: space.sm, paddingBottom: space.xxl, gap: space.xl },
  hero: { gap: space.md, alignItems: 'flex-start' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: color.accent },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  lockTag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill, borderWidth: LINE, borderColor: color.accent },
  tagText: { fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  strip: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  block: { alignSelf: 'stretch', height: 34, borderRadius: radius.sm, borderWidth: LINE, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  blockText: { fontWeight: '800', fontSize: 10, letterSpacing: 0.3, textTransform: 'uppercase' },
  hardDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'transparent' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  divided: { borderTopWidth: 1, borderTopColor: color.border },
  col: { width: 52, alignItems: 'center', textAlign: 'center' },
  center: { textAlign: 'center' },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.lg,
    borderRadius: radius.md, borderWidth: LINE, borderColor: 'transparent', backgroundColor: color.surface,
  },
  optionOn: { borderColor: color.accent, borderWidth: 2.5, backgroundColor: color.surface },
  optionTag: {
    position: 'absolute', top: -11, left: space.lg, paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.pill,
    backgroundColor: color.bg, borderWidth: LINE, borderColor: color.borderStrong,
  },
  optionTagOn: { backgroundColor: color.accent, borderColor: color.accent },
  stepDot: { width: 24, height: 24, borderRadius: radius.sm, borderWidth: LINE, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' },
  rail: { width: 2, flex: 1, minHeight: 16, backgroundColor: color.border, marginTop: 4 },
  included: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  benefit: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, gap: space.xs, borderTopWidth: 1, borderTopColor: color.border, backgroundColor: color.bg },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', columnGap: 2 },
  link: { minHeight: TAP, paddingHorizontal: space.sm, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
}));
