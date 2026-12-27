import type { ExpoConfig } from 'expo/config';
import identity from './src/app-identity.json';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { releaseErrors } = require('./scripts/releaseGuard') as { releaseErrors: (env: NodeJS.ProcessEnv) => string[] };

// §6.6: a production build fails here (and in the eas-build-pre-install hook) if Pro is unlocked or any
// staging / sandbox URL or key is present.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { googleUrlScheme } = require('./scripts/googleScheme') as { googleUrlScheme: (id: string | undefined) => string | null };
// Google sign-in (D20): the native module needs its reversed iOS client id as a URL scheme. No id → no plugin.
const googleScheme = googleUrlScheme(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID);

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { productionSportErrors } = require('./scripts/sportGuard') as { productionSportErrors: () => string[] };

const guard = releaseErrors(process.env);
if (guard.length) throw new Error(`Production release guard failed: ${guard.join(' ')}`);

// Rule 11: a production build fails if any sport in PRODUCTION_SPORTS is an unreviewed draft config.
if (process.env.EAS_BUILD_PROFILE === 'production') {
  const sportErrors = productionSportErrors();
  if (sportErrors.length) throw new Error(`Production sport guard failed: ${sportErrors.join(' ')}`);
}

const BG = '#0B0B0D';
// Shared with the home-screen widget (targets/widget mirrors it). Same value as src/widgets/snapshot.ts APP_GROUP.
const APP_GROUP = 'group.com.savinu.camp';

// PrivacyInfo.xcprivacy — what the app collects (only when signed in / online) and why. No tracking, no ads.
const collected = (type: string, linked: boolean, purposes: string[]) => ({
  NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${type}`,
  NSPrivacyCollectedDataTypeLinked: linked,
  NSPrivacyCollectedDataTypeTracking: false,
  NSPrivacyCollectedDataTypePurposes: purposes.map((p) => `NSPrivacyCollectedDataTypePurpose${p}`),
});

const config: ExpoConfig = {
  name: identity.name,
  slug: identity.slug,
  scheme: identity.scheme,
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: BG,
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: identity.bundleIdentifier,
    // @bacons/apple-targets signs the widget extension with this team (EAS env APPLE_TEAM_ID); prebuild warns without it.
    ...(process.env.APPLE_TEAM_ID ? { appleTeamId: process.env.APPLE_TEAM_ID } : {}),
    supportsTablet: false,
    deploymentTarget: '17.0',
    usesAppleSignIn: true,
    entitlements: { 'com.apple.security.application-groups': [APP_GROUP] },
    infoPlist: {
      CADisableMinimumFrameDurationOnPhone: true,
      ITSAppUsesNonExemptEncryption: false,
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: [
        collected('Fitness', true, ['AppFunctionality']),            // workouts, sets, schedule (backup)
        collected('Health', true, ['AppFunctionality']),             // check-in soreness / pain (backup)
        collected('UserID', true, ['AppFunctionality']),             // Supabase account id
        collected('EmailAddress', true, ['AppFunctionality']),       // Apple email (often a private relay), shown in Settings
        collected('PurchaseHistory', true, ['AppFunctionality']),    // RevenueCat subscription status
        collected('ProductInteraction', false, ['Analytics']),       // first-party events, per-install id
        collected('PhotosorVideos', true, ['AppFunctionality']),     // meal photo → OpenAI estimate (consented, not stored)
      ],
      NSPrivacyAccessedAPITypes: [
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp', NSPrivacyAccessedAPITypeReasons: ['C617.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime', NSPrivacyAccessedAPITypeReasons: ['35F9.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace', NSPrivacyAccessedAPITypeReasons: ['E174.1'] },
      ],
    },
  },
  platforms: ['ios'],
  plugins: [
    'expo-router',
    'expo-sqlite',
    '@bacons/apple-targets', // targets/widget: the Fuel home-screen widget (FormX port)
    '@react-native-community/datetimepicker',
    ['expo-notifications', { enableBackgroundRemoteNotifications: false }],
    'expo-apple-authentication',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 180, backgroundColor: BG, resizeMode: 'contain' }],
    ['expo-build-properties', { ios: { deploymentTarget: '17.0' } }],
    ...(googleScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme: googleScheme }] as [string, Record<string, string>]] : []),
    ['expo-camera', { cameraPermission: 'Take a photo of your meal or scan a food barcode.', recordAudioAndroid: false }],
    ['expo-image-picker', {
      photosPermission: 'Pick a photo of your meal to estimate what’s in it.',
      cameraPermission: 'Take a photo of your meal or scan a food barcode.',
      microphonePermission: false,
    }],
  ],
  experiments: { typedRoutes: true },
  owner: 'savinup21',
  extra: { eas: { projectId: '45288d1a-1b86-42f2-9a15-a8d6c4e7b0df' } },
};

export default config;
