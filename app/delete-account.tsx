// Delete account and data (§6.4). Typed confirmation ("DELETE").
// Signed in: Edge Function revokes the Apple token, deletes every row and the auth user. Then (or when signed
// out) the local database, the cached session and RevenueCat's identity are wiped and the app returns to Welcome,
// which explains that subscriptions are managed by Apple.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { flushEvents, track } from '../src/analytics/track';
import { useAuth } from '../src/auth/AuthProvider';
import { identifyPurchases } from '../src/purchases';
import { useApp } from '../src/state/AppData';
import { flash } from '../src/state/flash';
import { Button } from '../src/ui/Button';
import { Card } from '../src/ui/controls';
import { Icon } from '../src/ui/Icon';
import { T } from '../src/ui/Text';
import { color, GUTTER, radius, space } from '../src/ui/theme';

const CONFIRM_WORD = 'DELETE';
const DELETED_FLASH = 'deleted';

export default function DeleteAccount() {
  const auth = useAuth();
  const { actions } = useApp();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = typed.trim().toUpperCase() === CONFIRM_WORD;

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      track('account_deleted', { signedIn: !!auth.userId });
      await flushEvents(); // best effort, before the local queue is wiped
      await auth.deleteRemoteAccount(); // throws if the server couldn't delete → nothing local is touched
      await identifyPurchases(null); // RevenueCat logOut (clears its cached identity)
      flash.set('welcome', DELETED_FLASH);
      await actions.deleteLocalData(); // route guard returns to Welcome
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : 'Nothing was deleted. Try again.');
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ gap: space.sm }}>
        <Icon name="trash" size={28} color={color.danger} />
        <T variant="title2" accessibilityRole="header">Delete your account and data?</T>
        <T variant="callout" color={color.textMuted}>
          This permanently deletes your profile, plan, check-ins, logged sets and camps from this phone
          {auth.userId ? ' and from our servers, and disconnects Sign in with Apple' : ''}. It can’t be undone.
        </T>
      </View>
      <Card style={{ gap: space.sm }}>
        <T variant="subhead" style={{ fontWeight: '600' }}>Subscriptions are separate</T>
        <T variant="footnote" color={color.textMuted}>
          Apple bills subscriptions, so deleting your data doesn’t cancel them. Cancel in Settings › Apple ID › Subscriptions.
        </T>
      </Card>
      <View style={{ gap: space.sm }}>
        <T variant="subhead">Type {CONFIRM_WORD} to confirm</T>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder={CONFIRM_WORD}
          placeholderTextColor={color.textFaint}
          style={styles.input}
          accessibilityLabel={`Type ${CONFIRM_WORD} to confirm`}
          editable={!busy}
        />
      </View>
      {error ? <T variant="footnote" color={color.danger} accessibilityLiveRegion="assertive">{error}</T> : null}
      <Button label="Delete everything" kind="danger" disabled={!ready} loading={busy} onPress={remove} />
      <Button label="Cancel" kind="ghost" size="md" onPress={() => router.back()} disabled={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.xl, paddingBottom: space.xxl, gap: space.lg },
  input: {
    minHeight: 56, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: color.surfaceRaised,
    color: color.text, fontSize: 20, fontWeight: '600', letterSpacing: 2, borderWidth: 1, borderColor: color.border,
  },
});
