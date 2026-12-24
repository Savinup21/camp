// The one theme file. Dark only. Colours come from the athlete's palette (D30, src/ui/palettes.ts).
//
// How palette switching works without a restart:
//  - `color` is ONE shared object; applyPalette() overwrites its values in place.
//  - Module-level styles use themed(() => ({...})) instead of StyleSheet.create: a live view that rebuilds
//    itself the first time it's read after a palette change. Inline `color.x` in render is live already.
//  - app/_layout.tsx re-keys the screen tree on change, so everything renders again with the new colours.
import { useSyncExternalStore } from 'react';
import { StyleSheet } from 'react-native';
import { Storage } from 'expo-sqlite/kv-store';
import type { Intensity, Phase, SessionKind } from '../engine/types';
import { colorsFor, DEFAULT_PALETTE, isColourChoice, PALETTES, readableOn, sportAccent, SPORT_CHOICE, type ColourChoice, type Palette } from './palettes';

export const color: Palette = { ...PALETTES[DEFAULT_PALETTE].colors };

export const intensityColor: Record<Intensity, string> = {
  technical: '#7EA6FF',
  moderate: '#F6B93B',
  hard: color.danger,
  varies: color.textMuted, // a training day, how hard is decided on the day
};

export const intensityLabel: Record<Intensity, string> = {
  technical: 'Technical',
  moderate: 'Moderate',
  hard: 'Hard',
  varies: 'Varies',
};

export const kindColor: Record<SessionKind, string> = {
  full_body: color.accent,
  upper: '#FF8A5B',
  lower: color.accent,
  lower_light: '#F5A547',
  power: '#F5D547',
  strength_endurance: '#45C9D9',
  recovery: color.success,
};

export const kindLabel: Record<SessionKind, string> = {
  full_body: 'Full body',
  upper: 'Upper',
  lower: 'Lower',
  lower_light: 'Light legs',
  power: 'Power',
  strength_endurance: 'Strength-endurance',
  recovery: 'Recovery',
};

export const phaseColor: Record<Phase, string> = {
  general: '#4A4A52',
  base: '#45C9D9',
  max_strength: color.accent,
  power: '#F5D547',
  taper: '#7EA6FF',
  fight_week: color.success,
  recovery: '#8E8E96',
  off_season: '#4A4A52',
  pre_season: '#F5D547',
  in_season: '#45C9D9',
  post_season: '#8E8E96',
};

/** 4-pt grid. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
/** Rounded, Apple-style corners (back from D30's sharp Style B at the owner's request, 2026-11-16). */
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;
/** Outline weight for cards, chips and secondary buttons. */
export const LINE = 1.5;
/** HIG minimum tap target. */
export const TAP = 44;
export const GUTTER = 20;

export const type = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: 0.37 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: 0.36 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: 0.35 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600', letterSpacing: 0.38 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.41 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400', letterSpacing: -0.41 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400', letterSpacing: -0.32 },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: -0.24 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: -0.08 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0 },
  /** Small caps-style section label. */
  eyebrow: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.8 },
  /** Big numbers: reps, load, timers. */
  number: { fontSize: 44, lineHeight: 50, fontWeight: '700', letterSpacing: -0.5 },
} as const;

/** Shared motion lives in motion.ts; re-exported here so existing imports keep working. */
export { motion } from './motion';

// ---------- palette switching ----------
// The choice is 'sport' (default: the sport's accent on the dark base) or a palette the athlete picked (decision a:
// their pick wins). Only an explicit pick is saved under KEY; no KEY = sport colours. The sport id is mirrored in
// SPORT_KEY so the right accent applies synchronously, before the first screen draws.
const KEY = 'camp_palette';
const SPORT_KEY = 'camp_sport_theme';
let current: ColourChoice = SPORT_CHOICE;
let sport: string | null = null;
let version = 0;
const listeners = new Set<() => void>();

/** The current colour choice ('sport' or a palette id). */
export function paletteId(): ColourChoice { return current; }
/** The sport whose colours apply when the choice is 'sport'. */
export function themeSport(): string | null { return sport; }
export function paletteVersion(): number { return version; }
export function subscribePalette(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

function apply(choice: ColourChoice, sp: string | null) {
  current = choice;
  sport = sp;
  Object.assign(color, colorsFor(choice, sp));
  // Colours that follow the palette.
  kindColor.full_body = color.accent;
  kindColor.lower = color.accent;
  kindColor.recovery = color.success;
  phaseColor.max_strength = color.accent;
  phaseColor.fight_week = color.success;
  intensityColor.hard = color.danger;
  intensityColor.varies = color.textMuted;
  version += 1;
}

/** Text colour on a filled tint: onAccent on the accent itself, otherwise whichever of black/white reads better. */
export function onTint(tint: string): string {
  return tint === color.accent ? color.onAccent : readableOn(tint);
}

let returnTo: string | null = null;
/** Where to put the athlete back after the redraw (e.g. Settings), read once by the root layout. */
export function takePaletteReturn(): string | null { const r = returnTo; returnTo = null; return r; }

function redraw(stayOn: string | null) {
  returnTo = stayOn;
  listeners.forEach((fn) => fn());
}

/**
 * Switch colours now, save the choice on the phone, and redraw the app. 'sport' clears the saved pick, so the
 * sport's accent follows any later sport change. `stayOn`: route to come back to afterwards.
 */
export function setPalette(choice: ColourChoice, stayOn: string | null = null): void {
  if (choice === current) return;
  apply(choice, sport);
  try { if (choice === SPORT_CHOICE) Storage.removeItemSync(KEY); else Storage.setItemSync(KEY, choice); } catch { /* still applied for this session */ }
  redraw(stayOn);
}

/** Would switching the theme sport to `sp` change what's on screen (and so re-mount the screens)? */
export function sportThemeChanges(sp: string | null): boolean {
  return current === SPORT_CHOICE && colorsFor(SPORT_CHOICE, sp).accent !== color.accent;
}

/**
 * The athlete's sport changed (onboarding pick, Settings, or a profile restored from backup). Saves it; when the
 * colours follow the sport and the accent differs, re-colours the app. Returns true when the screens re-mount.
 */
export function setSportTheme(sp: string | null, stayOn: string | null = null): boolean {
  if (sp === sport) return false;
  const changes = sportThemeChanges(sp);
  try { if (sp) Storage.setItemSync(SPORT_KEY, sp); else Storage.removeItemSync(SPORT_KEY); } catch { /* not saved */ }
  if (!changes) { sport = sp; return false; }
  apply(current, sp);
  redraw(stayOn);
  return true;
}

/** The current sport's accent and whether it's what the app shows (false when the athlete picked a palette). */
export function useSportTheme(): { accent: string; accentText: string; active: boolean } {
  useSyncExternalStore(subscribePalette, paletteVersion);
  const accent = sportAccent(sport);
  return { accent, accentText: accent, active: current === SPORT_CHOICE };
}

// Saved choice + sport apply before the first screen draws (no flash of the default colours).
try {
  const saved = Storage.getItemSync(KEY);
  const sp = Storage.getItemSync(SPORT_KEY);
  const choice: ColourChoice = isColourChoice(saved) ? saved : SPORT_CHOICE;
  if (choice !== SPORT_CHOICE || sp) apply(choice, sp ?? null);
} catch { /* first launch or storage unavailable → default */ }

/**
 * StyleSheet that follows the palette: `const styles = themed(() => ({ card: { backgroundColor: color.surface } }))`.
 * Reads are live; the sheet is rebuilt on first read after a palette change.
 */
export function themed<S extends Parameters<typeof StyleSheet.create>[0]>(make: () => S): Readonly<S> {
  let built = -1;
  let sheet = {} as S;
  const get = (): S => {
    if (built !== version) { sheet = StyleSheet.create(make()); built = version; }
    return sheet;
  };
  return new Proxy({} as Readonly<S>, {
    get: (_t, k) => (get() as Record<string | symbol, unknown>)[k],
    has: (_t, k) => k in get(),
    ownKeys: () => Reflect.ownKeys(get()),
    getOwnPropertyDescriptor: (_t, k) => {
      const d = Reflect.getOwnPropertyDescriptor(get(), k);
      return d ? { ...d, configurable: true } : undefined;
    },
  });
}
