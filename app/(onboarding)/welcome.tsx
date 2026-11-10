import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { useAuth } from '../../src/auth/AuthProvider';
import * as AppleAuthentication from 'expo-apple-authentication';
import { APP_NAME, APP_PROMISE, DISCLAIMER, LINKS } from '../../src/config';
import { flash, useFlash } from '../../src/state/flash';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { T } from '../../src/ui/Text';
import { color, radius, space } from '../../src/ui/theme';
import type { SFSymbol } from 'expo-symbols';

const POINTS: { icon: SFSymbol; text: string }[] = [
  { icon: 'calendar.badge.clock', text: 'Heavy lifting lands away from hard sparring.' },
  { icon: 'gauge.with.dots.needle.33percent', text: 'A 10-second check-in adjusts today when you’re beat up.' },
  { icon: 'flag.checkered', text: 'Fight-camp mode builds strength → power → taper toward your date.' },
];

export default function Welcome() {
  const auth = useAuth();
  const [restoring, setRestoring] = useState(false);
  const deleted = useFlash('welcome') === 'deleted';
  // Reinstall / new phone: sign in → sync pulls the profile → the route guard skips onboarding.
  const restore = async () => {
    setRestoring(true);
    const r = await auth.signIn();
    setRestoring(false);
    if (r.error) Alert.alert('Sign-in didn’t work', r.error);
    else if (r.ok) setTimeout(() => Alert.alert('Signed in', 'If you had a plan, it’s loading now. If not, set one up — it’ll be backed up.'), 600);
  };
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
            <View style={{ gap: space.xs }}>
              <T variant="footnote" color={color.textMuted} center>Already have an account?</T>
              {/* HIG / guideline 4.8: Sign in with Apple must use Apple's own button. */}
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE_OUTLINE}
                cornerRadius={radius.md}
                style={[styles.apple, restoring ? { opacity: 0.5 } : null]}
                onPress={restoring ? () => undefined : restore}
              />
            </View>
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

const styles = StyleSheet.create({
  points: { gap: space.lg, paddingTop: space.md },
  point: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  iconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  apple: { height: 44, width: '100%' },
});
