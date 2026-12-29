// Colour palettes (D30): every palette stays readable and keeps the meaning of red (hard) and green (ready).
import { contrast, DEFAULT_PALETTE, hue, isPaletteId, PALETTE_IDS, PALETTES } from '../../src/ui/palettes';

const HEX = /^#[0-9A-F]{6}$/i;

describe('colour palettes', () => {
  it('has the 9 palettes, the default (Camp cyan) first', () => {
    expect(PALETTE_IDS).toHaveLength(9);
    expect(PALETTE_IDS[0]).toBe(DEFAULT_PALETTE);
    expect(isPaletteId('volt')).toBe(true);
    expect(isPaletteId('pink')).toBe(false);
    expect(isPaletteId(null)).toBe(false);
  });

  it.each(PALETTE_IDS)('%s: every colour is a hex value (overlay aside)', (id) => {
    for (const [k, v] of Object.entries(PALETTES[id].colors)) {
      if (k !== 'overlay') expect(v).toMatch(HEX);
    }
  });

  it.each(PALETTE_IDS)('%s: text is readable', (id) => {
    const c = PALETTES[id].colors;
    for (const bg of [c.bg, c.surface, c.surfaceRaised]) {
      expect(contrast(c.text, bg)).toBeGreaterThanOrEqual(7);
      expect(contrast(c.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(c.textFaint, c.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accent, c.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.borderStrong, c.bg)).toBeGreaterThanOrEqual(1.5); // outlines visible
  });

  it.each(PALETTE_IDS)('%s: hard stays red, ready stays green, both visible', (id) => {
    const c = PALETTES[id].colors;
    const red = hue(c.danger);
    expect(red < 20 || red > 340).toBe(true);
    const green = hue(c.success);
    expect(green).toBeGreaterThan(90);
    expect(green).toBeLessThan(180);
    expect(contrast(c.danger, c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.success, c.bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('text on tints', () => {
  it('picks the readable one of black/white', () => {
    const { readableOn, contrast } = jest.requireActual('../../src/ui/palettes') as typeof import('../../src/ui/palettes');
    for (const tint of ['#F6B93B', '#7EA6FF', '#FF4D55', '#D4FF3A', '#D7263D', '#3D8BFF', '#A1A1A8']) {
      expect(contrast(readableOn(tint), tint)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('swatch strip (picker rows)', () => {
  it('shows each palette by its ground, raised surface, accent, ready and hard colours, in that order', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { paletteSwatches, PALETTES: P } = require('../../src/ui/palettes') as typeof import('../../src/ui/palettes');
    const c = P.corner_orange.colors;
    expect(paletteSwatches('corner_orange')).toEqual([c.bg, c.surfaceRaised, c.accent, c.success, c.danger]);
  });
});
