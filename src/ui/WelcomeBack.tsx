// First-screen extras (moved from Welcome when the sport question became the first screen, all-sports Part 2):
// the "account deleted" note and the returning-athlete sign-in. Returning athletes never have to pick a sport first.
import { router } from 'expo-router';
import { Linking } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { LINKS } from '../config';
import { flash, useFlash } from '../state/flash';
import { Button } from './Button';
import { Card } from './controls';
import { T } from './Text';
import { color, space } from './theme';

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

/** One quiet link → the full-screen sign-in (app/(onboarding)/welcome-back.tsx). */
export function ReturningSignIn() {
  const auth = useAuth();
  // Reinstall / new phone: sign in → sync pulls the profile → the route guard skips onboarding.
  if (!auth.available || auth.userId) return null;
  return <Button label="I already have an account" kind="ghost" size="md" onPress={() => router.push('/welcome-back')} />;
}
