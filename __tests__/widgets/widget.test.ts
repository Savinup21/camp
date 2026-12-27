// Fuel home-screen widget (FormX's nutrition widget, 2026-12-27): snapshot contract, Pro gating, colours,
// and that the native side (Swift, config) names the same App Group, file, version and fields.
import { readFileSync } from 'fs';
import { join } from 'path';
import type { NutritionDay } from '../../src/nutrition/day';
import { PALETTES, DEFAULT_PALETTE, type Palette } from '../../src/ui/palettes';
import { APP_GROUP, buildWidgetSnapshot, widgetColors, widgetNutrition, WIDGET_SNAPSHOT_VERSION } from '../../src/widgets/snapshot';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const swift = (f: string) => read(`targets/widget/${f}`);

const day = (over: Partial<NutritionDay> = {}): NutritionDay => ({
  date: '2026-12-27',
  load: 'moderate',
  range: {
    load: 'moderate',
    kcal: { min: 2400, max: 2800 },
    protein: { min: 128, max: 176 },
    carbs: { min: 400, max: 560 },
    fat: { min: 64, max: 96 },
    why: { key: 'fuel_moderate' } as never,
  },
  totals: { kcal: 1234.4, protein: 88.6, carbs: 140.2, fat: 41.5 },
  meals: [],
  burned: 0,
  budget: 2600,
  targets: null,
  goalMet: false,
  cutLocked: false,
  ...over,
});

describe('widget snapshot', () => {
  it('Pro: the Fuel ring budget and the range tops as macro targets, rounded', () => {
    expect(widgetNutrition(day(), true)).toEqual({
      calories_consumed: 1234, calories_target: 2600,
      protein_g: 89, protein_target_g: 176,
      carbs_g: 140, carbs_target_g: 560,
      fat_g: 42, fat_target_g: 96,
    });
  });

  it('Pro with a goal: the goal macros win over the range', () => {
    const n = widgetNutrition(day({ budget: 2105, targets: { proteinG: 180, carbsG: 210, fatG: 60 } }), true);
    expect(n).toMatchObject({ calories_target: 2105, protein_target_g: 180, carbs_target_g: 210, fat_target_g: 60 });
  });

  it('free: totals only, no targets (the budget is Pro)', () => {
    const n = widgetNutrition(day(), false);
    expect(n.calories_consumed).toBe(1234);
    expect([n.calories_target, n.protein_target_g, n.carbs_target_g, n.fat_target_g]).toEqual([null, null, null, null]);
  });

  it('no body weight (no range, no budget): no targets even for Pro', () => {
    const n = widgetNutrition(day({ range: null, budget: null }), true);
    expect([n.calories_target, n.protein_target_g, n.carbs_target_g, n.fat_target_g]).toEqual([null, null, null, null]);
  });

  it('not onboarded → nutrition null; carries version, day and time', () => {
    const s = buildWidgetSnapshot({ date: '2026-12-27', updatedAt: '2026-12-27T10:00:00.000Z', day: null, pro: true, palette: PALETTES[DEFAULT_PALETTE].colors });
    expect(s).toMatchObject({ version: WIDGET_SNAPSHOT_VERSION, date: '2026-12-27', updated_at: '2026-12-27T10:00:00.000Z', nutrition: null });
  });

  it('colours follow the palette; non-hex values are left for Swift to default', () => {
    const p = PALETTES.volt.colors;
    expect(widgetColors(p)).toEqual({ background: p.bg, text: p.text, text_muted: p.textMuted, accent: p.accent, over_target: p.warning });
    const odd: Palette = { ...p, textMuted: 'rgba(255,255,255,0.7)' };
    expect(widgetColors(odd)).not.toHaveProperty('text_muted');
  });
});

describe('native side agrees with the app', () => {
  it('one App Group everywhere: app config, writer constant, Swift loader; the target mirrors the config', () => {
    expect(read('app.config.ts')).toContain(`const APP_GROUP = '${APP_GROUP}'`);
    expect(read('app.config.ts')).toContain("'com.apple.security.application-groups': [APP_GROUP]");
    expect(read('app.config.ts')).toContain("'@bacons/apple-targets'");
    expect(swift('Snapshot.swift')).toContain(`static let appGroupId = "${APP_GROUP}"`);
    expect(swift('expo-target.config.js')).toContain("config.ios.entitlements['com.apple.security.application-groups']");
  });

  it('same file name and schema version', () => {
    expect(read('src/widgets/writer.ts')).toContain("'widget-snapshot.json'");
    expect(swift('Snapshot.swift')).toContain('"widget-snapshot.json"');
    expect(swift('Snapshot.swift')).toContain(`supportedVersion = ${WIDGET_SNAPSHOT_VERSION}`);
  });

  it('every JSON key the app writes is decoded by Snapshot.swift', () => {
    const s = buildWidgetSnapshot({ date: '2026-12-27', updatedAt: 'x', day: day(), pro: true, palette: PALETTES[DEFAULT_PALETTE].colors });
    const keys = [...Object.keys(s), ...Object.keys(s.nutrition!), ...Object.keys(s.theme)];
    const src = swift('Snapshot.swift');
    for (const k of keys) {
      const snake = k.includes('_');
      expect(snake ? src.includes(`"${k}"`) : new RegExp(`\\b${k}\\b`).test(src)).toBe(true);
    }
  });

  it("Swift's fallback colours are Camp's default palette", () => {
    const p = PALETTES[DEFAULT_PALETTE].colors;
    const t = swift('Theme.swift');
    expect(t).toContain(`defaultBackground = "${p.bg}"`);
    expect(t).toContain(`defaultText = "${p.text}"`);
    expect(t).toContain(`defaultTextMuted = "${p.textMuted}"`);
    expect(t).toContain(`defaultAccent = "${p.accent}"`);
    expect(t).toContain(`defaultOverTarget = "${p.warning}"`);
  });

  it('small + medium, deep link to the Fuel tab, no FormX names left', () => {
    const w = swift('NutritionWidget.swift');
    expect(w).toContain('.supportedFamilies([.systemSmall, .systemMedium])');
    expect(w).toContain('camp://fuel');
    expect(read('app/(tabs)/fuel.tsx').length).toBeGreaterThan(0);
    for (const f of ['NutritionWidget.swift', 'index.swift', 'Snapshot.swift', 'Theme.swift', 'expo-target.config.js']) {
      expect(swift(f)).not.toMatch(/formx:\/\/|group\.com\.angageperera|"FormX/);
    }
  });

  it('the widget-refresh module is iOS-only and the app mounts WidgetSync', () => {
    expect(JSON.parse(read('modules/widget-refresh/expo-module.config.json')).platforms).toEqual(['apple']);
    expect(read('app/_layout.tsx')).toContain('<WidgetSync />');
  });
});
