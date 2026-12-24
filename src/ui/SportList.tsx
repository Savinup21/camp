// The sport list (onboarding first screen, Settings → Sport): grouped by family, with a search field once the
// list is long. "Other sport" is always shown, so a sport that isn't listed still has an answer.
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { FALLBACK_SPORT, getSport, groupedSports, searchSports, type SportId } from '../sports';
import { Icon } from './Icon';
import { OptionRow } from './OptionRow';
import { T } from './Text';
import { color, radius, space, themed } from './theme';

/** Show the search field from this many sports up. */
export const SEARCH_FROM = 10;

export function SportList({ selected, onPick }: { selected: SportId | null | undefined; onPick: (s: SportId) => void }) {
  const [query, setQuery] = useState('');
  const all = groupedSports();
  const count = all.reduce((n, g) => n + g.sports.length, 0);
  const groups = searchSports(all, query);
  const shownOther = groups.some((g) => g.sports.some((s) => s.id === FALLBACK_SPORT));
  return (
    <View style={{ gap: space.lg }}>
      {count >= SEARCH_FROM ? (
        <View style={styles.search}>
          <Icon name="magnifyingglass" size={16} color={color.textMuted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Search sports" placeholderTextColor={color.textFaint}
            style={styles.input} autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" accessibilityLabel="Search sports" />
        </View>
      ) : null}
      {groups.map((g) => (
        <View key={g.family} style={{ gap: space.sm }} accessibilityRole="radiogroup" accessibilityLabel={g.label}>
          {all.length > 1 ? <T variant="eyebrow" color={color.textMuted} accessibilityRole="header">{g.label}</T> : null}
          {g.sports.map((s) => (
            <OptionRow key={s.id} label={s.displayName} selected={selected === s.id} onPress={() => onPick(s.id)} />
          ))}
        </View>
      ))}
      {!shownOther ? (
        <View style={{ gap: space.sm }}>
          <T variant="footnote" color={color.textMuted}>Not listed? Pick Other sport and Camp uses general words.</T>
          <OptionRow label={getSport(FALLBACK_SPORT).displayName} selected={selected === FALLBACK_SPORT} onPress={() => onPick(FALLBACK_SPORT)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  search: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, minHeight: 44,
    backgroundColor: color.surface, borderRadius: radius.md,
  },
  input: { flex: 1, color: color.text, fontSize: 17, paddingVertical: space.sm },
}));
