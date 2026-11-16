import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useAuth } from '../../src/auth/AuthProvider';
import { APP_NAME, APP_PROMISE, DISCLAIMER, LINKS } from '../../src/config';
import { flash, useFlash } from '../../src/state/flash';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { SignInButtons } from '../../src/ui/SignInButtons';
import { T } from '../../src/ui/Text';
import { color, LINE, radius, space, themed } from '../../src/ui/theme';
import type { SFSymbol } from 'expo-symbols';

const POINTS: { icon: SFSymbol; text: string }[] = [
  { icon: 'calendar.badge.clock', text: 'Heavy lifting lands away from hard sparring.' },
  { icon: 'gauge.with.dots.needle.33percent', text: 'A 10-second check-in adjusts today when you’re beat up.' },
  { icon: 'flag.checkered', text: 'Fight-camp mode builds strength → power → taper toward your date.' },
];

export default function Welcome() {
  const auth = useAuth();
  const deleted = useFlash('welcome') === 'deleted';
  // Returning athletes: one quiet link under "Get started"; the sign-in pair only appears when asked for.
  const [signingIn, setSigningIn] = useState(false);
  // Reinstall / new phone: sign in → sync pulls the profile → the route guard skips onboarding.
  const restored = () => setTimeout(() => Alert.alert('Signed in', 'If you had a plan, it’s loading now. If not, set one up — it’ll be backed up.'), 600);
  return (
    <OnboardingFrame
      step="welcome"
      title={APP_NAME}
      subtitle={APP_PROMISE}
      cta="Get started"
      onNext={() => router.push('/sport')}
      below={(
        <>
          {auth.available && !auth.userId ? (
            signingIn ? (
              <View style={{ gap: space.sm }}>
                <View style={styles.or}>
                  <View style={styles.rule} />
                  <T variant="eyebrow" color={color.textMuted}>Welcome back</T>
                  <View style={styles.rule} />
                </View>
                <SignInButtons onSignedIn={restored} />
              </View>
            ) : (
              <Button label="I already have an account" kind="ghost" size="md" onPress={() => setSigningIn(true)} />
            )
          ) : null}
          <T variant="caption" color={color.textFaint} center>{DISCLAIMER}</T>
        </>
      )}
    >
      {deleted ? (
        <Card style={{ gap: space.sm }}>
          <T variant="headline">Your account and data are deleted</T>
          <T variant="footnote" color={color.textMuted}>
            Subscriptions are managed by Apple and aren’t cancelled by deleting your data. Cancel in Settings › Apple ID › Subscriptions.
          </T>
          <Button label="Manage subscriptions" kind="secondary" size="md" onPress={() => { void Linking.openURL(LINKS.manageSubscriptions); }} />
          <Button label="Dismiss" kind="ghost" size="md" onPress={() => flash.clear()} />
        </Card>
      ) : null}
      <View style={styles.points}>
        {POINTS.map((p) => (
          <View key={p.text} style={styles.point}>
            <View style={styles.iconWrap}><Icon name={p.icon} size={20} color={color.accent} /></View>
            <T variant="callout" style={{ flex: 1 }}>{p.text}</T>
          </View>
        ))}
      </View>
      <T variant="footnote" color={color.textMuted}>
        Built for fighters who lift 2–6 days a week around their training. Takes about a minute to set up.
      </T>
    </OnboardingFrame>
  );
}

const styles = themed(() => ({
  points: { gap: space.lg, paddingTop: space.md },
  point: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  iconWrap: { width: 40, height: 40, borderRadius: radius.md, borderWidth: LINE, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' },
  or: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.xs },
  rule: { flex: 1, height: 1, backgroundColor: color.border },
}));
