// Colour picker (D30): onboarding ("Pick your colours") and Settings → Colours.
// Each tile is drawn in its OWN palette, so the athlete sees the real colours before choosing.
// Tapping switches the whole app at once (theme.setPalette); the choice is saved on the phone.
// Motion: none — the app re-draws in the new colours, which is the feedback.
import { usePathname } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { track } from '../analytics/track';
import { haptic } from './haptics';
import { Icon } from './Icon';
import { PALETTE_IDS, PALETTES, type PaletteId } from './palettes';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, LINE, paletteId, radius, setPalette, space, subscribePalette, themed } from './theme';

export function PalettePicker({ where, compact = false }: { where: 'onboarding' | 'settings'; compact?: boolean }) {
  const current = useSyncExternalStore(subscribePalette, paletteId);
  const path = usePathname();
  const pick = (id: PaletteId) => {
    if (id === current) return;
    haptic.select();
    track('palette_chosen', { palette: id, where });
    // Onboarding resumes on its own saved step; elsewhere come back to this screen after the redraw.
    setPalette(id, where === 'settings' ? path : null);
  };
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="App colours">
      {PALETTE_IDS.map((id) => {
        const p = PALETTES[id];
        const c = p.colors;
        const on = id === current;
        return (
          <Pressy
            key={id}
            onPress={() => pick(id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={p.name}
            style={[styles.tile, compact ? styles.tileCompact : null, { backgroundColor: c.bg, borderColor: on ? c.accent : c.borderStrong, borderWidth: on ? 2.5 : LINE }]}
          >
            {/* Mini Today screen in this palette: a reason line, an outlined card, the main button. */}
            <View style={{ gap: compact ? 3 : 5 }}>
              <View style={[styles.bar, { width: '45%', backgroundColor: c.accent, height: compact ? 3 : 4 }]} />
              <View style={[styles.bar, { width: '80%', backgroundColor: c.text }]} />
              {compact ? null : <View style={[styles.bar, { width: '60%', backgroundColor: c.textMuted }]} />}
              <View style={[styles.miniCard, { borderColor: c.borderStrong, height: compact ? 12 : 20 }]}>
                <View style={[styles.dot, { backgroundColor: c.danger }]} />
                <View style={[styles.dot, { backgroundColor: c.success }]} />
              </View>
              <View style={[styles.button, { backgroundColor: c.accent, height: compact ? 8 : 12 }]} />
            </View>
            {compact ? null : (
              <View style={styles.label}>
                <T variant="footnote" color={c.text} style={{ fontWeight: '600', flex: 1 }} numberOfLines={1}>{p.name}</T>
                {on ? <Icon name="checkmark" size={13} color={c.accent} weight="bold" /> : null}
              </View>
            )}
          </Pressy>
        );
      })}
      {compact ? (
        <T variant="footnote" color={color.textMuted} style={styles.current}>{PALETTES[current].name}</T>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { width: '48.5%', borderRadius: radius.md, padding: space.md, gap: space.sm },
  tileCompact: { width: '23.3%', padding: space.sm, minHeight: 64 },
  bar: { height: 5, borderRadius: 2 },
  miniCard: { borderWidth: 1, borderRadius: 3, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 4 },
  dot: { width: 5, height: 5, borderRadius: 1 },
  button: { borderRadius: 2 },
  label: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  current: { width: '100%' },
}));
