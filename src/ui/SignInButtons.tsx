// Sign-in buttons (D20): Sign in with Apple (Apple's own button, guideline 4.8) and, when configured,
// "Continue with Google" (Google's branding: white, standard "G" mark, dark label). Same height, stacked.
import * as AppleAuthentication from 'expo-apple-authentication';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '../auth/AuthProvider';
import { haptic } from './haptics';
import { T } from './Text';
import { radius, space } from './theme';

function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden>
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

interface Props {
  /** Apple's wording: "Sign in" (restore) or "Continue" (purchase flows). */
  verb?: 'sign_in' | 'continue';
  /** Apple button style on dark backgrounds. */
  appleStyle?: 'white' | 'outline';
  height?: number;
  onSignedIn?: () => void;
}

export function SignInButtons({ verb = 'sign_in', appleStyle = 'white', height = 50, onSignedIn }: Props) {
  const auth = useAuth();
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);
  if (!auth.available) return null;

  const run = async (which: 'apple' | 'google') => {
    if (busy) return;
    setBusy(which);
    const r = which === 'apple' ? await auth.signIn() : await auth.signInWithGoogle();
    setBusy(null);
    if (r.ok) { haptic.success(); onSignedIn?.(); } else if (r.error) Alert.alert('Sign-in didn’t work', r.error);
  };

  return (
    <View style={{ gap: space.sm }}>
      {auth.appleAvailable ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={verb === 'continue' ? AppleAuthentication.AppleAuthenticationButtonType.CONTINUE : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={appleStyle === 'outline' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE_OUTLINE : AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
          cornerRadius={radius.md}
          style={[{ height, width: '100%' }, busy ? { opacity: 0.5 } : null]}
          onPress={() => { void run('apple'); }}
        />
      ) : null}
      {auth.googleAvailable ? (
        <Pressable onPress={() => { void run('google'); }} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Continue with Google"
          style={({ pressed }) => [styles.google, { height }, pressed || busy ? { opacity: 0.75 } : null]}>
          {busy === 'google' ? <ActivityIndicator color="#1F1F1F" /> : <GoogleG />}
          <T variant="headline" style={styles.googleLabel}>Continue with Google</T>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  google: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, width: '100%',
    borderRadius: radius.md, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#747775',
  },
  googleLabel: { color: '#1F1F1F', fontWeight: '600' },
});
