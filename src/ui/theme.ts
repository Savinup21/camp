// The one theme file. Dark only. Colours come from the athlete's palette (D30, src/ui/palettes.ts).
//
// How palette switching works without a restart:
//  - `color` is ONE shared object; applyPalette() overwrites its values in place.
//  - Module-level styles use themed(() => ({...})) instead of StyleSheet.create: a live view that rebuilds
//    itself the first time it's read after a palette change. Inline `color.x` in render is live already.
//  - app/_layout.tsx re-keys the screen tree on change, so everything renders again with the new colours.
import { StyleSheet } from 'react-native';
import { Easing } from 'react-native-reanimated';
import { Storage } from 'expo-sqlite/kv-store';
import type { Intensity, Phase, SessionKind } from '../engine/types';
import { DEFAULT_PALETTE, isPaletteId, PALETTES, readableOn, type Palette, type PaletteId } from './palettes';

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
};

/** 4-pt grid. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
/** Style B (D30): sharp, outlined. "pill" is a small tag radius now, not a full pill. */
export const radius = { sm: 4, md: 6, lg: 6, pill: 4 } as const;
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

export const motion = {
  easeOut: Easing.bezier(0.23, 1, 0.32, 1),
  easeInOut: Easing.bezier(0.77, 0, 0.175, 1),
  press: 120,
  small: 180,
} as const;

// ---------- palette switching ----------
const KEY = 'camp_palette';
let current: PaletteId = DEFAULT_PALETTE;
let version = 0;
const listeners = new Set<() => void>();

export function paletteId(): PaletteId { return current; }
export function paletteVersion(): number { return version; }
export function subscribePalette(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

function apply(id: PaletteId) {
  current = id;
  Object.assign(color, PALETTES[id].colors);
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

/** Switch palette now, save it on the phone, and redraw the app. `stayOn`: route to come back to afterwards. */
export function setPalette(id: PaletteId, stayOn: string | null = null): void {
  if (id === current) return;
  returnTo = stayOn;
  apply(id);
  try { Storage.setItemSync(KEY, id); } catch { /* not saved; still applied for this session */ }
  listeners.forEach((fn) => fn());
}

// Saved palette applies before the first screen draws (no flash of the default colours).
try {
  const saved = Storage.getItemSync(KEY);
  if (isPaletteId(saved) && saved !== DEFAULT_PALETTE) apply(saved);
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
