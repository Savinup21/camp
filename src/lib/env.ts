// Public runtime config (inlined by Expo from EXPO_PUBLIC_* at build time). See .env.example.
// Everything degrades gracefully when unset: the app stays fully usable offline.
export const ENV = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  revenueCatIosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
  /** Google sign-in (D20). Public OAuth client ids — not secrets. */
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
} as const;

export const hasSupabase = ENV.supabaseUrl.length > 0 && ENV.supabaseAnonKey.length > 0;
export const hasRevenueCat = ENV.revenueCatIosKey.length > 0;
export const hasGoogle = hasSupabase && ENV.googleIosClientId.endsWith('.apps.googleusercontent.com') && ENV.googleWebClientId.endsWith('.apps.googleusercontent.com');
