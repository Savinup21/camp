// Public runtime config (inlined by Expo from EXPO_PUBLIC_* at build time). See .env.example.
// Everything degrades gracefully when unset: the app stays fully usable offline.
export const ENV = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  revenueCatIosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
} as const;

export const hasSupabase = ENV.supabaseUrl.length > 0 && ENV.supabaseAnonKey.length > 0;
export const hasRevenueCat = ENV.revenueCatIosKey.length > 0;
