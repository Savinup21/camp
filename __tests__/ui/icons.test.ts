// Icons (design polish Part 3): one map, one style (SF Symbols), outline when idle → filled when selected.
import { ICON_SIZE, icons, TAB_ICONS } from '../../src/ui/icons';

it('every tab has an outline and its filled pair', () => {
  for (const [tab, pair] of Object.entries(TAB_ICONS)) {
    expect([tab, pair.filled]).toEqual([tab, `${pair.outline}.fill`]);
    expect(pair.outline.endsWith('.fill')).toBe(false);
  }
  expect(Object.keys(TAB_ICONS)).toEqual(['today', 'week', 'workouts', 'fuel', 'log']);
});

it('one size grid: 24 in the tab bar and buttons, 20 inside text rows', () => {
  expect(ICON_SIZE).toEqual({ tab: 24, button: 24, row: 20 });
});

it('named icons point at the tab outlines, so the style changes in one place', () => {
  expect(icons.today).toBe(TAB_ICONS.today.outline);
  expect(icons.week).toBe(TAB_ICONS.week.outline);
  expect(icons.workouts).toBe(TAB_ICONS.workouts.outline);
});
