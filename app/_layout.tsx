import { DarkTheme, router, Stack, ThemeProvider, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setAnalyticsSport } from '../src/analytics/track';
import { AuthProvider } from '../src/auth/AuthProvider';
import { ProProvider, usePro } from '../src/purchases/ProProvider';
import { AppDataProvider, useApp } from '../src/state/AppData';
import { PlateDraftProvider } from '../src/state/PlateDraft';
import { ReminderSync } from '../src/state/ReminderSync';
import { WidgetSync } from '../src/state/WidgetSync';
import { T } from '../src/ui/Text';
import { color, GUTTER, space, themed, paletteVersion, setSportTheme, subscribePalette, takePaletteReturn } from '../src/ui/theme';

const navTheme = () => ({
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: color.bg, card: color.bg, text: color.text, border: color.border, primary: color.accent },
});

const pushHeader = () => ({
  headerShown: true,
  headerStyle: { backgroundColor: color.bg },
  headerTintColor: color.text,
  headerShadowVisible: false,
  headerLargeStyle: { backgroundColor: color.bg },
  // Chevron only: the screen behind is the tab group, whose route name "(tabs)" would otherwise show as the back title.
  headerBackButtonDisplayMode: 'minimal',
} as const);

/** After a palette switch re-mounts the screens, put the athlete back where they were (e.g. Settings). */
function PaletteReturn() {
  const path = usePathname();
  useEffect(() => {
    const to = takePaletteReturn();
    if (to && to !== path) requestAnimationFrame(() => router.push(to as never));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function Gate() {
  const { data, status } = useApp();
  if (status.state === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={color.textMuted} />
      </View>
    );
  }
  if (status.state === 'error') {
    return (
      <View style={styles.center}>
        <T variant="title3" center>Couldn’t open your training data</T>
        <T variant="callout" color={color.textMuted} center>{status.error.message}</T>
        <T variant="footnote" color={color.textFaint} center>Close the app fully and open it again. Your data stays on this phone.</T>
      </View>
    );
  }
  const onboarded = !!data.profile;
  return (
    <>
    <WidgetSync />
    {onboarded ? <ReminderSync /> : null}
    {onboarded ? <PaletteReturn /> : null}
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="session/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="summary/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="camp" options={{ presentation: 'modal' }} />
        <Stack.Screen name="camp-edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="season-edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="sport-pick" options={{ presentation: 'modal' }} />
        <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="settings" options={{ ...pushHeader(), title: 'Settings', headerLargeTitleEnabled: true }} />
        <Stack.Screen name="exercise/[id]" options={{ ...pushHeader(), title: '', headerBackTitle: 'Log', headerBackButtonDisplayMode: 'default' }} />
        <Stack.Screen name="schedule" options={{ ...pushHeader(), title: 'Your usual week' }} />
        <Stack.Screen name="appearance" options={{ ...pushHeader(), title: 'Colours' }} />
        <Stack.Screen name="delete-account" options={{ presentation: 'modal' }} />
        <Stack.Screen name="food-photo" options={{ presentation: 'modal' }} />
        <Stack.Screen name="plate" options={{ presentation: 'modal', gestureEnabled: false }} />
        <Stack.Screen name="food-scan" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="nutrition-goal" options={{ presentation: 'modal' }} />
        <Stack.Screen name="cardio-log" options={{ presentation: 'modal' }} />
        <Stack.Screen name="workout-new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="workout-edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="split" options={{ presentation: 'modal' }} />
        <Stack.Screen name="split-day" options={{ presentation: 'modal' }} />
        <Stack.Screen name="plan-settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="exercise-prefs" options={{ presentation: 'modal' }} />
        <Stack.Screen name="check-in" options={{ presentation: 'modal' }} />
        {/* Page-sheet modal (not formSheet): a fixed-detent formSheet gave its flex:1 content zero height → blank sheet. */}
        <Stack.Screen name="food-add" options={{ presentation: 'modal' }} />
        <Stack.Screen
          name="week-edit"
          options={{ presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true, sheetCornerRadius: 24 }}
        />
      </Stack.Protected>
    </Stack>
    </>
  );
}

/** Tells the planner whether training preferences apply (ProProvider sits inside AppDataProvider). Waits for the cached entitlement. */
/**
 * Keeps the theme's sport in step with the profile: an existing install's first launch, a profile restored from
 * backup, a deleted account. Onboarding sets it itself (no profile yet), so a missing profile only clears it after
 * there was one.
 */
function SportThemeSync() {
  const { data } = useApp();
  const sport = data.profile?.sport ?? null;
  const had = useRef(false);
  useEffect(() => {
    // Onboarding sets the analytics sport from the draft until the profile exists; only a real sign-out-style change clears it.
    if (sport) { had.current = true; setAnalyticsSport(sport); setSportTheme(sport); }
    else if (had.current) { had.current = false; setAnalyticsSport(null); setSportTheme(null); }
  }, [sport]);
  return null;
}

function ProGate() {
  const { pro, ready } = usePro();
  const { actions } = useApp();
  useEffect(() => { if (ready) actions.setPro(pro); }, [ready, pro, actions]);
  return null;
}

export default function RootLayout() {
  // Palette change → new nav colours, and the screen tree re-mounts so every screen draws in the new colours.
  const v = useSyncExternalStore(subscribePalette, paletteVersion);
  const theme = useMemo(navTheme, [v]);
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider value={theme}>
          <AppDataProvider>
            <AuthProvider>
              <ProProvider>
                <ProGate />
                <SportThemeSync />
                <StatusBar style="light" />
                <PlateDraftProvider>
                  <Gate key={v} />
                </PlateDraftProvider>
              </ProProvider>
            </AuthProvider>
          </AppDataProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  center: { flex: 1, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: GUTTER },
}));
