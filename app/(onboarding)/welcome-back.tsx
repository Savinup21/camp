// Returning athlete (first screen → "I already have an account"): a full-screen sign-in instead of buttons
// squeezed under the sport list. Signing in pulls the profile; once it lands, the root Stack.Protected guard
// swaps onboarding for the app on its own. An account with no plan yet comes back here → set one up.
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/auth/AuthProvider';
import { Button } from '../../src/ui/Button';
import { Card } from '../../src/ui/controls';
import { Icon } from '../../src/ui/Icon';
import { Pressy } from '../../src/ui/Pressy';
import { SignInButtons } from '../../src/ui/SignInButtons';
import { T } from '../../src/ui/Text';
import { color, GUTTER, radius, space, themed } from '../../src/ui/theme';

const BRINGS_BACK = [
  { icon: 'figure.strengthtraining.traditional' as const, text: 'Your plan, picked up where you left it' },
  { icon: 'chart.line.uptrend.xyaxis' as const, text: 'Every logged set, lift chart and meal' },
  { icon: 'creditcard.fill' as const, text: 'Pro, if you bought it with this account' },
];

const expoGo = Constants.executionEnvironment === 'storeClient';

export default function WelcomeBack() {
  const auth = useAuth();
  const close = () => { if (router.canGoBack()) router.back(); else router.replace('/sport'); };
  // Profile found → the guard leaves onboarding before this fires. No profile → there was no plan to restore.
  const signedIn = () => setTimeout(() => {
    close();
    Alert.alert('Signed in', 'If you had a plan, it’s loading now. If not, set one up — it’ll be backed up to this account.');
  }, 900);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressy onPress={close} accessibilityLabel="Close" style={styles.close}>
          <Icon name="xmark" size={18} color={color.textMuted} />
        </Pressy>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.badge}>
          <Icon name="person.crop.circle.badge.checkmark" size={40} color={color.accent} weight="regular" />
        </View>
        <View style={{ gap: space.sm }}>
          <T variant="largeTitle" accessibilityRole="header">Welcome back</T>
          <T variant="callout" color={color.textMuted}>Sign in with the account you used before and Camp brings everything back.</T>
        </View>
        <Card style={{ gap: space.md }}>
          {BRINGS_BACK.map((p) => (
            <View key={p.text} style={styles.row}>
              <Icon name={p.icon} size={18} color={color.accent} />
              <T variant="callout" style={{ flex: 1 }}>{p.text}</T>
            </View>
          ))}
        </Card>
      </ScrollView>
      <View style={styles.footer}>
        {!auth.ready ? (
          <ActivityIndicator color={color.textMuted} style={{ paddingVertical: space.lg }} />
        ) : auth.available ? (
          <SignInButtons verb="sign_in" onSignedIn={signedIn} />
        ) : (
          <T variant="footnote" color={color.textMuted} center>Sign-in isn’t available in this version of the app.</T>
        )}
        {__DEV__ && expoGo ? (
          <T variant="caption" color={color.textFaint} center>Expo Go: Apple sign-in is rejected (wrong app id) and Google is missing. Use the dev build.</T>
        ) : null}
        <Button label="I’m new — set up my plan" kind="ghost" size="md" onPress={close} />
        <T variant="footnote" color={color.textFaint} center>We only get your email. Nothing is posted anywhere.</T>
      </View>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  top: { flexDirection: 'row', paddingHorizontal: GUTTER - 8, paddingTop: space.sm },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xl, gap: space.xl },
  badge: {
    width: 72, height: 72, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center',
    backgroundColor: color.surface, borderWidth: 1, borderColor: color.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.sm, gap: space.md },
}));
