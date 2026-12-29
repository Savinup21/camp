// All-sports Part 3a: the sport changes only the accent, and every sport's accent passes AA on the dark base.
import { SPORT_CONFIGS } from '../../src/sports';
import {
  AA_TEXT, choiceName, effectiveAccent, choiceSwatches, colorsFor, contrast, DEFAULT_PALETTE, isColourChoice, PALETTES, sportAccent, sportColors, SPORT_CHOICE,
} from '../../src/ui/palettes';

const base = PALETTES[DEFAULT_PALETTE].colors;

describe.each(SPORT_CONFIGS.map((c) => c.id))('%s colours', (id) => {
  const c = sportColors(id);
  it('accent reads as text (4.5:1) and as icons / large UI (3:1) on every dark surface', () => {
    for (const bg of [c.bg, c.surface, c.surfaceRaised]) {
      expect(contrast(c.accent, bg)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrast(c.accent, bg)).toBeGreaterThanOrEqual(3);
    }
  });
  it('text on the accent (buttons) reads', () => expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(AA_TEXT));
  it('only the accent family changes; layout colours, red (hard) and green (ready) stay', () => {
    const { accent, accentPressed, onAccent, chartBar, ...rest } = c;
    const { accent: _a, accentPressed: _b, onAccent: _c, chartBar: _d, ...baseRest } = base;
    expect(rest).toEqual(baseRest);
    expect([accent, accentPressed, onAccent, chartBar].every((x) => /^#[0-9A-F]{6}$/i.test(x))).toBe(true);
  });
});

describe('sport colours', () => {
  it('Camp 2.0: every sport uses the one cyan accent by default', () => {
    expect(base.accent).toBe('#2BD4E8');
    for (const c of SPORT_CONFIGS) expect(sportColors(c.id)).toBe(base);
  });
  it('no sport yet → the default palette', () => expect(sportColors(null)).toBe(base));
  it('an accent that fails AA falls back to the sport’s accentText', () => {
    expect(contrast('#1B1F3A', base.bg)).toBeLessThan(AA_TEXT);
    expect(effectiveAccent({ accent: '#1B1F3A', accentText: '#8FA0FF' })).toBe('#8FA0FF');
    expect(effectiveAccent({ accent: '#3D8BFF', accentText: '#FFFFFF' })).toBe('#3D8BFF');
    expect(sportAccent('mma')).toBe('#3D8BFF');
  });
  it('choices: Camp colours first, palettes by name; a picked palette wins regardless of sport', () => {
    expect(isColourChoice(SPORT_CHOICE)).toBe(true);
    expect(isColourChoice('volt')).toBe(true);
    expect(isColourChoice('pink')).toBe(false);
    expect(choiceName(SPORT_CHOICE, 'bjj')).toBe('Camp colours');
    expect(choiceName(SPORT_CHOICE, null)).toBe('Camp colours');
    expect(choiceName('blue_corner', 'bjj')).toBe('Cobalt');
    expect(colorsFor('volt', 'mma')).toBe(PALETTES.volt.colors);
    expect(colorsFor(SPORT_CHOICE, 'mma').accent).toBe('#2BD4E8');
    expect(choiceSwatches(SPORT_CHOICE, 'wrestling')[2]).toBe('#2BD4E8');
  });
});
