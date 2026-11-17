// Colour picker (D30): onboarding ("Pick your colours") and Settings → Colours.
// Controlled: tapping a row only changes `value` and the live preview, which is drawn in THAT palette's colours.
// The app re-colours once, when the screen applies the choice (Continue / "Use these colours") — re-colouring
// re-mounts the screen tree, so doing it on every tap made the picker jump, flash and lose its place.
// Rows reuse the paywall's plan-card pattern: outlined, radio on the left, accent border when chosen.
import { View } from 'react-native';
import { Radio } from './controls';
import { haptics } from './haptics';
import { paletteSwatches, PALETTE_IDS, PALETTES, type Palette, type PaletteId } from './palettes';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, LINE, radius, space, themed } from './theme';

/** A slice of Today, in `c`'s colours, with real type and parts — what the app will actually look like. */
export function PalettePreview({ id }: { id: PaletteId }) {
  const c: Palette = PALETTES[id].colors;
  return (
    <View style={[styles.preview, { backgroundColor: c.bg, borderColor: c.borderStrong }]}
      accessible accessibilityLabel={`Preview of ${PALETTES[id].name}`}>
      <View style={styles.previewHead}>
        <T variant="eyebrow" color={c.textMuted}>Today · Tue</T>
        <View style={[styles.tag, { borderColor: c.success }]}>
          <T variant="caption" color={c.success} style={styles.tagText}>Ready</T>
        </View>
      </View>
      <View style={[styles.session, { borderColor: c.borderStrong }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="headline" color={c.text}>Lower body</T>
          <T variant="footnote" color={c.textMuted}>Heavy legs — 48h before Thursday’s hard training.</T>
        </View>
        <View style={[styles.tag, { backgroundColor: c.danger, borderColor: c.danger }]}>
          <T variant="caption" color={c.bg} style={styles.tagText}>Hard Thu</T>
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: c.surfaceRaised }]}>
        <View style={[styles.fill, { backgroundColor: c.accent }]} />
      </View>
      <View style={[styles.cta, { backgroundColor: c.accent }]}>
        <T variant="headline" color={c.onAccent} style={styles.ctaText}>Start session</T>
      </View>
    </View>
  );
}

function Swatches({ id }: { id: PaletteId }) {
  const s = paletteSwatches(id);
  return (
    <View style={styles.swatches} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {s.map((hex, i) => <View key={`${hex}-${i}`} style={[styles.swatch, { backgroundColor: hex }, i === 0 ? styles.swatchGround : null]} />)}
    </View>
  );
}

export function PalettePicker({ value, onChange }: { value: PaletteId; onChange: (id: PaletteId) => void }) {
  return (
    <View style={{ gap: space.lg }}>
      <PalettePreview id={value} />
      <View style={{ gap: space.sm }} accessibilityRole="radiogroup" accessibilityLabel="App colours">
        {PALETTE_IDS.map((id) => {
          const on = id === value;
          return (
            <Pressy key={id} onPress={() => { if (!on) { haptics.select(); onChange(id); } }}
              accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={PALETTES[id].name}
              style={[styles.row, on ? styles.rowOn : null]} scaleTo={0.98}>
              <Radio on={on} />
              <T variant="headline" style={{ flex: 1 }} numberOfLines={1}>{PALETTES[id].name}</T>
              <Swatches id={id} />
            </Pressy>
          );
        })}
      </View>
    </View>
  );
}

/** Settings row: the current palette at a glance; opens the picker screen. */
export function PaletteSummary({ id }: { id: PaletteId }) {
  return (
    <View style={styles.summary}>
      <T variant="callout" style={{ flex: 1 }} numberOfLines={1}>{PALETTES[id].name}</T>
      <Swatches id={id} />
    </View>
  );
}

const styles = themed(() => ({
  preview: { borderRadius: radius.md, borderWidth: LINE, padding: space.lg, gap: space.md },
  previewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  session: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: LINE },
  tag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill, borderWidth: LINE },
  tagText: { fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { width: '62%', height: '100%', borderRadius: 2 },
  cta: { minHeight: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontWeight: '800', fontSize: 14, letterSpacing: 1, textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 56, borderRadius: radius.md, borderWidth: LINE, borderColor: 'transparent', backgroundColor: color.surface },
  rowOn: { borderColor: color.accent, borderWidth: 2.5, backgroundColor: color.surface },
  swatches: { flexDirection: 'row', gap: 4 },
  swatch: { width: 16, height: 16, borderRadius: 3 },
  swatchGround: { borderWidth: 1, borderColor: color.borderStrong },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.md },
}));
