// First-screen extras (moved from Welcome when the sport question became the first screen, all-sports Part 2):
// the "account deleted" note and the returning-athlete sign-in. Returning athletes never have to pick a sport first.
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { LINKS } from '../config';
import { flash, useFlash } from '../state/flash';
import { Button } from './Button';
import { Card } from './controls';
import { SignInButtons } from './SignInButtons';
import { T } from './Text';
import { color, space, themed } from './theme';

/** The note shown after deleting the account (flash set by app/delete-account.tsx). */
export function DeletedNote() {
  const deleted = useFlash('welcome') === 'deleted';
  if (!deleted) return null;
  return (
    <Card style={{ gap: space.sm }}>
      <T variant="headline">Your account and data are deleted</T>
      <T variant="footnote" color={color.textMuted}>
        Subscriptions are managed by Apple and aren’t cancelled by deleting your data. Cancel in Settings › Apple ID › Subscriptions.
      </T>
      <Button label="Manage subscriptions" kind="secondary" size="md" onPress={() => { void Linking.openURL(LINKS.manageSubscriptions); }} />
      <Button label="Dismiss" kind="ghost" size="md" onPress={() => flash.clear()} />
    </Card>
  );
}

/** One quiet link; the sign-in pair only appears when asked for. */
export function ReturningSignIn() {
  const auth = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  // Reinstall / new phone: sign in → sync pulls the profile → the route guard skips onboarding.
  const restored = () => setTimeout(() => Alert.alert('Signed in', 'If you had a plan, it’s loading now. If not, set one up — it’ll be backed up.'), 600);
  if (!auth.available || auth.userId) return null;
  return signingIn ? (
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
  );
}

const styles = themed(() => ({
  or: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.xs },
  rule: { flex: 1, height: 1, backgroundColor: color.border },
}));
