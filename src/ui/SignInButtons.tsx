// Sign-in buttons (D20): Sign in with Apple (Apple's own button, guideline 4.8) and, when configured,
// "Continue with Google". One look everywhere: a matched pair of dark OUTLINED buttons, one height, which is the
// app's own outlined style (Style B) — and both brands' official dark treatments:
//  - Apple: the system button in WHITE_OUTLINE style (Apple HIG: for dark backgrounds).
//  - Google: the dark theme from Google's branding guidelines (fill #131314, stroke #8E918F, text #E3E3E3,
//    full-colour "G"). Apple is listed first and always shown when Google is (4.8).
import * as AppleAuthentication from 'expo-apple-authentication';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '../auth/AuthProvider';
import { haptics } from './haptics';
import { T } from './Text';
import { radius, space } from './theme';

/** One height for every sign-in button in the app. */
export const SIGN_IN_HEIGHT = 52;

const GOOGLE_DARK = { fill: '#131314', stroke: '#8E918F', text: '#E3E3E3' } as const;

function GoogleG({ size = 20 }: { size?: number }) {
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
  /** Apple's wording: "Sign in" (restore an account) or "Continue" (inside a flow). Google matches it. */
  verb?: 'sign_in' | 'continue';
  onSignedIn?: () => void;
}

export function SignInButtons({ verb = 'sign_in', onSignedIn }: Props) {
  const auth = useAuth();
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);
  if (!auth.available) return null;

  const run = async (which: 'apple' | 'google') => {
    if (busy) return;
    setBusy(which);
    const r = which === 'apple' ? await auth.signIn() : await auth.signInWithGoogle();
    setBusy(null);
    if (r.ok) { haptics.success(); onSignedIn?.(); } else if (r.error) Alert.alert('Sign-in didn’t work', r.error);
  };
  const googleLabel = verb === 'continue' ? 'Continue with Google' : 'Sign in with Google';

  return (
    <View style={{ gap: space.sm }}>
      {auth.appleAvailable ? (
        <View style={busy ? { opacity: busy === 'apple' ? 0.6 : 0.4 } : null} pointerEvents={busy ? 'none' : 'auto'}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={verb === 'continue' ? AppleAuthentication.AppleAuthenticationButtonType.CONTINUE : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE_OUTLINE}
            cornerRadius={radius.md}
            style={styles.apple}
            onPress={() => { void run('apple'); }}
          />
          {busy === 'apple' ? <ActivityIndicator color="#FFFFFF" style={StyleSheet.absoluteFill} /> : null}
        </View>
      ) : null}
      {auth.googleAvailable ? (
        <Pressable onPress={() => { void run('google'); }} disabled={!!busy} accessibilityRole="button" accessibilityLabel={googleLabel}
          accessibilityState={{ busy: busy === 'google', disabled: !!busy }}
          style={({ pressed }) => [styles.google, pressed ? styles.googlePressed : null, busy && busy !== 'google' ? { opacity: 0.4 } : null]}>
          {busy === 'google' ? <ActivityIndicator color={GOOGLE_DARK.text} /> : <GoogleG />}
          <T variant="headline" style={styles.googleLabel} maxFontSizeMultiplier={1.3} numberOfLines={1}>{googleLabel}</T>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  apple: { height: SIGN_IN_HEIGHT, width: '100%' },
  google: {
    height: SIGN_IN_HEIGHT, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    borderRadius: radius.md, backgroundColor: GOOGLE_DARK.fill, borderWidth: 1, borderColor: GOOGLE_DARK.stroke,
  },
  googlePressed: { backgroundColor: '#1E1F20' },
  // Sized to sit level with Apple's system label at the same button height.
  googleLabel: { color: GOOGLE_DARK.text, fontSize: 19, fontWeight: '500', letterSpacing: -0.2 },
});
