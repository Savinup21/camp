// Save your plan (D22): sign up / sign in inside onboarding, right after the commitment — the moment the plan
// feels like theirs. Optional (guideline 5.1.1: core features work without an account).
// Always shown (no auto-skip — that raced the async availability check). Three states:
// signed in → confirm + continue; sign-in available → buttons + skip; unavailable in this build → say so + continue.
// Signing in as a returning athlete pulls their profile and the route guard drops them straight into the app.
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { TurboModuleRegistry } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { hasGoogle, hasSupabase } from '../../src/lib/env';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '../../src/auth/AuthProvider';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { SignInButtons } from '../../src/ui/SignInButtons';
import { T } from '../../src/ui/Text';
import { color, space } from '../../src/ui/theme';

const PERKS = [
  { icon: 'icloud.fill' as const, text: 'Your plan, logs and progress are backed up' },
  { icon: 'iphone' as const, text: 'Pick up where you left off on a new phone' },
  { icon: 'creditcard.fill' as const, text: 'Purchases follow your account' },
];

export default function AccountStep() {
  const auth = useAuth();
  const next = () => router.push('/building');

  const footer = auth.userId ? (
    <Button label="Continue" onPress={next} />
  ) : !auth.ready ? (
    <ActivityIndicator color={color.textMuted} style={{ paddingVertical: space.lg }} />
  ) : auth.available ? (
    <>
      <SignInButtons verb="continue" height={52} onSignedIn={next} />
      <Button label="Skip for now" kind="ghost" size="md" onPress={next} />
    </>
  ) : (
    <>
      <T variant="footnote" color={color.textMuted} center>Sign-in isn’t available in this version of the app. You can sign in later from Settings.</T>
      <Button label="Continue" onPress={next} />
    </>
  );

  return (
    <OnboardingFrame
      step="account"
      title={auth.userId ? 'You’re signed in' : 'Save your plan'}
      subtitle={auth.userId
        ? `Backing up to ${auth.email ?? 'your account'}.`
        : 'Create a free account in one tap. Already have one? Same buttons — we’ll bring your plan back.'}
      below={footer}
    >
      <Card style={{ gap: space.md }}>
        {PERKS.map((p) => (
          <View key={p.text} style={styles.row}>
            <Icon name={p.icon} size={18} color={color.accent} />
            <T variant="callout" style={{ flex: 1 }}>{p.text}</T>
          </View>
        ))}
      </Card>
      {__DEV__ ? <SignInDebug /> : null}
      {!auth.userId ? (
        <T variant="footnote" color={color.textFaint}>We only get your email. No posts, no contacts. You can delete your account any time in Settings.</T>
      ) : null}
    </OnboardingFrame>
  );
}

/** Dev only: which sign-in check fails on this phone. */
function SignInDebug() {
  const [apple, setApple] = useState<string>('…');
  useEffect(() => { AppleAuthentication.isAvailableAsync().then((v) => setApple(v ? 'yes' : 'no')).catch((e) => setApple(`err ${String(e)}`)); }, []);
  const yn = (b: boolean) => (b ? 'yes' : 'no');
  const env = Constants.executionEnvironment === 'storeClient' ? 'Expo Go' : String(Constants.executionEnvironment);
  const line = [
    `app: ${env}`,
    `supabase: ${yn(hasSupabase)}`, `apple: ${apple}`,
    `google ids: ${yn(hasGoogle)}`, `google native: ${yn(!!TurboModuleRegistry.get('RNGoogleSignin'))}`,
  ].join(' · ');
  return <T variant="caption" color={color.textFaint} selectable>{line}</T>;
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: space.sm } });
