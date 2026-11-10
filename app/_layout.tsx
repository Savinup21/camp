import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../src/auth/AuthProvider';
import { ProProvider } from '../src/purchases/ProProvider';
import { AppDataProvider, useApp } from '../src/state/AppData';
import { T } from '../src/ui/Text';
import { color, GUTTER, space } from '../src/ui/theme';

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: color.bg, card: color.bg, text: color.text, border: color.border, primary: color.accent },
};

const pushHeader = {
  headerShown: true,
  headerStyle: { backgroundColor: color.bg },
  headerTintColor: color.text,
  headerShadowVisible: false,
  headerLargeStyle: { backgroundColor: color.bg },
} as const;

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
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="session/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="summary/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="camp-edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="settings" options={{ ...pushHeader, title: 'Settings', headerLargeTitleEnabled: true }} />
        <Stack.Screen name="exercise/[id]" options={{ ...pushHeader, title: '', headerBackTitle: 'Log' }} />
        <Stack.Screen name="schedule" options={{ ...pushHeader, title: 'Your usual week' }} />
        <Stack.Screen name="delete-account" options={{ presentation: 'modal' }} />
        <Stack.Screen name="food-photo" options={{ presentation: 'modal' }} />
        <Stack.Screen name="food-scan" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="nutrition-goal" options={{ presentation: 'modal' }} />
        <Stack.Screen name="cardio-log" options={{ presentation: 'modal' }} />
        <Stack.Screen name="workout-new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="plan-settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="check-in" options={{ presentation: 'modal' }} />
        {/* Page-sheet modal (not formSheet): a fixed-detent formSheet gave its flex:1 content zero height → blank sheet. */}
        <Stack.Screen name="food-add" options={{ presentation: 'modal' }} />
        <Stack.Screen
          name="week-edit"
          options={{ presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true, sheetCornerRadius: 24 }}
        />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <AppDataProvider>
            <AuthProvider>
              <ProProvider>
                <StatusBar style="light" />
                <Gate />
              </ProProvider>
            </AuthProvider>
          </AppDataProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  center: { flex: 1, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: GUTTER },
});
