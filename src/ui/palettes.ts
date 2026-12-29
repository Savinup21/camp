// Colour palettes (design pass, D30). The athlete picks one in onboarding or Settings → Colours.
// Every palette is dark, keeps red for hard days (danger) and green for "ready" (success), and is checked in
// __tests__/state/palettes.test.ts for contrast. Pure data → tested in Node.
//
// All-sports brief Part 3 (decision a): "Sport colours" is the default choice — the dark base with the athlete's
// sport accent. A palette the athlete picks themselves wins over it.
import { getSport } from '../sports';

export interface Palette {
  bg: string;
  surface: string;
  surfaceRaised: string;
  surfacePressed: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentPressed: string;
  onAccent: string;
  success: string;
  warning: string;
  danger: string;
  overlay: string;
  chartBar: string;
  chartGrid: string;
  chartLine2: string;
}

/** Ids are stored (kv-store) and never renamed; only the display names changed (all-sports brief). */
export type PaletteId = 'camp_cyan' | 'corner_orange' | 'blood_bone' | 'title_belt' | 'blue_corner' | 'red_corner' | 'army' | 'volt' | 'canvas';

/** Camp 2.0 §14: dark, premium, one cyan accent for the important interactions. */
export const DEFAULT_PALETTE: PaletteId = 'camp_cyan';

export const PALETTES: Record<PaletteId, { name: string; colors: Palette }> = {
  camp_cyan: {
    name: 'Camp',
    colors: {
      bg: '#0A0B0D', surface: '#13151A', surfaceRaised: '#1B1E24', surfacePressed: '#23272E', border: '#252A31', borderStrong: '#39404A',
      text: '#F2F5F7', textMuted: '#A0A7B0', textFaint: '#6A717B',
      accent: '#2BD4E8', accentPressed: '#1FB9CC', onAccent: '#03191C',
      success: '#3FD68E', warning: '#F6B93B', danger: '#FF4D55', overlay: 'rgba(0,0,0,0.6)',
      chartBar: '#2BD4E8', chartGrid: '#252A31', chartLine2: '#8E9BFF',
    },
  },
  corner_orange: {
    name: 'Ember',
    colors: {
      bg: '#0B0B0D', surface: '#141417', surfaceRaised: '#1D1D21', surfacePressed: '#25252A', border: '#26262B', borderStrong: '#3A3A42',
      text: '#F4F3EF', textMuted: '#A1A1A8', textFaint: '#6B6B73',
      accent: '#FF5B35', accentPressed: '#E54E2C', onAccent: '#140805',
      success: '#3FD68E', warning: '#F6B93B', danger: '#FF4D55', overlay: 'rgba(0,0,0,0.6)',
      chartBar: '#F5512C', chartGrid: '#26262B', chartLine2: '#3F8EE6',
    },
  },
  blood_bone: {
    name: 'Bone',
    colors: {
      bg: '#000000', surface: '#0F0D0B', surfaceRaised: '#1A1714', surfacePressed: '#24201C', border: '#24201C', borderStrong: '#3F3934',
      text: '#EDE4D3', textMuted: '#A89F92', textFaint: '#736B61',
      accent: '#D7263D', accentPressed: '#B81F33', onAccent: '#FFF4EC',
      success: '#5BC98B', warning: '#F2B23E', danger: '#FF5A4E', overlay: 'rgba(0,0,0,0.65)',
      chartBar: '#E0343F', chartGrid: '#24201C', chartLine2: '#5E9BE0',
    },
  },
  title_belt: {
    name: 'Gold',
    colors: {
      bg: '#0E0E10', surface: '#16161A', surfaceRaised: '#1F1F23', surfacePressed: '#28282D', border: '#25241F', borderStrong: '#3E3C36',
      text: '#F5F1E8', textMuted: '#A7A196', textFaint: '#736E64',
      accent: '#E8B33A', accentPressed: '#CC9C2E', onAccent: '#1A1305',
      success: '#4FD18F', warning: '#F08A3E', danger: '#FF5148', overlay: 'rgba(0,0,0,0.6)',
      chartBar: '#E8B33A', chartGrid: '#25241F', chartLine2: '#3F8EE6',
    },
  },
  blue_corner: {
    name: 'Cobalt',
    colors: {
      bg: '#0A0F1C', surface: '#101727', surfaceRaised: '#172033', surfacePressed: '#1E2940', border: '#1A2335', borderStrong: '#2C3954',
      text: '#EEF2F8', textMuted: '#97A3B8', textFaint: '#66728A',
      accent: '#3D8BFF', accentPressed: '#2F74DB', onAccent: '#04122B',
      success: '#3FD68E', warning: '#F6B93B', danger: '#FF5A60', overlay: 'rgba(0,0,0,0.6)',
      chartBar: '#3D8BFF', chartGrid: '#1A2335', chartLine2: '#F5A547',
    },
  },
  red_corner: {
    name: 'Signal red',
    colors: {
      bg: '#0A0E17', surface: '#0F1522', surfaceRaised: '#161E2E', surfacePressed: '#1D2639', border: '#1A2234', borderStrong: '#2C3850',
      text: '#EEF1F6', textMuted: '#97A0B2', textFaint: '#666F84',
      accent: '#FF3B3B', accentPressed: '#DB2F2F', onAccent: '#1A0303',
      success: '#3FD68E', warning: '#F6B93B', danger: '#FF7A5C', overlay: 'rgba(0,0,0,0.6)',
      chartBar: '#FF4B4B', chartGrid: '#1A2234', chartLine2: '#3F8EE6',
    },
  },
  army: {
    name: 'Army green',
    colors: {
      bg: '#0D0F0B', surface: '#14170F', surfaceRaised: '#1C2016', surfacePressed: '#24291C', border: '#22261D', borderStrong: '#3B4032',
      text: '#ECEDE2', textMuted: '#A2A592', textFaint: '#6F7262',
      accent: '#FF7A1A', accentPressed: '#E06814', onAccent: '#1C0D02',
      success: '#7FCF6A', warning: '#F2C94C', danger: '#FF5148', overlay: 'rgba(0,0,0,0.6)',
      chartBar: '#FF7A1A', chartGrid: '#22261D', chartLine2: '#6FA8DC',
    },
  },
  volt: {
    name: 'Volt',
    colors: {
      bg: '#0C0D10', surface: '#131418', surfaceRaised: '#1B1D22', surfacePressed: '#23252B', border: '#212328', borderStrong: '#383B43',
      text: '#F2F4F5', textMuted: '#9DA2AA', textFaint: '#6A6F79',
      accent: '#D4FF3A', accentPressed: '#B8E02A', onAccent: '#121A00',
      success: '#3FD68E', warning: '#F6B93B', danger: '#FF4D55', overlay: 'rgba(0,0,0,0.6)',
      chartBar: '#C8F23A', chartGrid: '#212328', chartLine2: '#3F8EE6',
    },
  },
  canvas: {
    name: 'Canvas',
    colors: {
      bg: '#100D0B', surface: '#18140F', surfaceRaised: '#211B16', surfacePressed: '#2A231D', border: '#251F1A', borderStrong: '#3F362E',
      text: '#F2EBE1', textMuted: '#A99E92', textFaint: '#746A5F',
      accent: '#E8622C', accentPressed: '#CC5325', onAccent: '#1A0904',
      success: '#6CCB8A', warning: '#F2B23E', danger: '#FF5A4E', overlay: 'rgba(0,0,0,0.6)',
      chartBar: '#E8622C', chartGrid: '#251F1A', chartLine2: '#5E9BE0',
    },
  },
};

export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];

/** The colours a picker row shows for a palette: ground, raised surface, accent, ready (green), hard (red). */
export function paletteSwatches(id: PaletteId): string[] {
  const c = PALETTES[id].colors;
  return [c.bg, c.surfaceRaised, c.accent, c.success, c.danger];
}

export function isPaletteId(v: unknown): v is PaletteId {
  return typeof v === 'string' && v in PALETTES;
}

// ---------- contrast helpers (WCAG 2.x), used by the tests ----------
function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** Readable text on a filled tint: near-black or near-white, whichever contrasts more. */
export function readableOn(fill: string): string {
  return contrast('#111113', fill) >= contrast('#FFFFFF', fill) ? '#111113' : '#FFFFFF';
}
/** Hue in degrees, 0–360. */
export function hue(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

// ---------- sport colours (all-sports Part 3) ----------
/** The colour choice: the sport's own accent ('sport', default) or one of the palettes, picked by the athlete. */
export const SPORT_CHOICE = 'sport' as const;
export type ColourChoice = typeof SPORT_CHOICE | PaletteId;
export const isColourChoice = (v: unknown): v is ColourChoice => v === SPORT_CHOICE || isPaletteId(v);

/** AA for text: 4.5:1. Icons and large UI: 3:1. */
export const AA_TEXT = 4.5;

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 - f)))).toString(16).padStart(2, '0');
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`.toUpperCase();
}

/**
 * The accent a sport actually uses on the dark base: its accent when that reads as text (AA 4.5:1), otherwise its
 * accentText. The accent is used for text, icons and fills alike, so it must pass as text.
 */
export function effectiveAccent(t: { accent: string; accentText?: string }, bg: string = PALETTES[DEFAULT_PALETTE].colors.bg): string {
  return contrast(t.accent, bg) >= AA_TEXT ? t.accent : t.accentText ?? t.accent;
}
export const sportAccent = (sport: string | null | undefined): string => effectiveAccent(getSport(sport).theme);

const CONSISTENT_ACCENT = true;

/**
 * Sport colours: the default dark base, only the accent changes (buttons, selected tab, progress ring, highlights).
 * No sport yet (first screen of a fresh install) → the default palette as it is.
 */
export function sportColors(sport: string | null | undefined): Palette {
  const base = PALETTES[DEFAULT_PALETTE].colors;
  // Camp 2.0 §14: one consistent accent (cyan) for every sport by default; sport accents stay for illustrations.
  if (!sport || CONSISTENT_ACCENT) return base;
  const accent = sportAccent(sport);
  if (accent.toUpperCase() === base.accent.toUpperCase()) return base;
  return { ...base, accent, accentPressed: shade(accent, 0.1), onAccent: readableOn(accent), chartBar: accent };
}

/** Colours for a choice. */
export function colorsFor(choice: ColourChoice, sport: string | null | undefined): Palette {
  return choice === SPORT_CHOICE ? sportColors(sport) : PALETTES[choice].colors;
}

/** Display name for a choice ("Boxing colours" / "Cobalt"). */
export function choiceName(choice: ColourChoice, sport: string | null | undefined): string {
  return choice === SPORT_CHOICE ? (sport && !CONSISTENT_ACCENT ? `${getSport(sport).displayName} colours` : 'Camp colours') : PALETTES[choice].name;
}

/** Picker swatches for any choice: ground, raised surface, accent, ready (green), hard (red). */
export function choiceSwatches(choice: ColourChoice, sport: string | null | undefined): string[] {
  const c = colorsFor(choice, sport);
  return [c.bg, c.surfaceRaised, c.accent, c.success, c.danger];
}
