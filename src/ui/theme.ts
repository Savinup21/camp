// The one theme file. Dark by default (and only, for the MVP).
import { Easing } from 'react-native-reanimated';
import type { Intensity, SessionKind } from '../engine/types';

export const color = {
  bg: '#0B0B0D',
  surface: '#151518',
  surfaceRaised: '#1D1D21',
  surfacePressed: '#25252A',
  border: '#2A2A30',
  borderStrong: '#3A3A42',
  text: '#F4F3EF',
  textMuted: '#A1A1A8',
  textFaint: '#6B6B73',
  accent: '#FF5B35', // corner red-orange
  accentPressed: '#E54E2C',
  onAccent: '#140805',
  success: '#3FD68E',
  warning: '#F6B93B',
  danger: '#FF4D55',
  overlay: 'rgba(0,0,0,0.6)',
  /** Single-series chart bars — accent stepped into the dark-mode lightness band (validated: L 0.48–0.67, ≥3:1 on surface). */
  chartBar: '#F5512C',
  chartGrid: '#26262B',
  /** Second chart series (estimated max). Validated with chartBar on surface: L band, CVD ΔE 26, ≥ 3:1. */
  chartLine2: '#3F8EE6',
} as const;

export const intensityColor: Record<Intensity, string> = {
  technical: '#7EA6FF',
  moderate: '#F6B93B',
  hard: '#FF4D55',
  varies: '#A1A1A8', // a training day, how hard is decided on the day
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

export const phaseColor: Record<import('../engine/types').Phase, string> = {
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
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;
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
