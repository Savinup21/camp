// Settings → Sport (all-sports Part 2, list form for Part 4's longer list): pick, confirm, and — if a running camp
// or season doesn't fit the new sport — ask before ending it (decision 3). Never ends one on its own.
import { router } from 'expo-router';
import { Alert, AccessibilityInfo, ScrollView, View } from 'react-native';
import { track } from '../src/analytics/track';
import { type SportId } from '../src/sports';
import { useApp } from '../src/state/AppData';
import { sportChangePrompt } from '../src/state/sportChange';
import { safely } from '../src/ui/safely';
import { SportList } from '../src/ui/SportList';
import { T } from '../src/ui/Text';
import { color, GUTTER, setSportTheme, space, themed } from '../src/ui/theme';

export default function SportPick() {
  const { data, actions } = useApp();
  const p = data.profile;
  if (!p) return null;

  const pick = (to: SportId) => {
    if (to === p.sport) { router.back(); return; }
    const prompt = sportChangePrompt(p.sport, to, data.camp, undefined, data.season ?? null);
    const apply = async (end: boolean) => {
      const ok = await safely('change your sport', async () => {
        if (end && prompt.camp?.ends === 'season') await actions.closeSeason();
        else if (end) await actions.closeCamp();
        await actions.updateProfile({ ...p, sport: to });
        return true;
      });
      if (!ok) return;
      AccessibilityInfo.announceForAccessibility('Plan rebuilt from today.');
      track('sport_selected', { sport: to, source: 'settings' });
      router.back();
      setSportTheme(to, '/settings'); // the sport's accent, unless they picked their own colours
    };
    const askCamp = () => {
      const c = prompt.camp;
      if (!c) { void apply(false); return; }
      Alert.alert(c.title, c.message, [
        { text: 'Cancel', style: 'cancel' },
        { text: c.keep, onPress: () => { void apply(false); } },
        { text: c.end, style: 'destructive', onPress: () => { void apply(true); } },
      ]);
    };
    Alert.alert(prompt.title, prompt.message, [{ text: 'Cancel', style: 'cancel' }, { text: 'Switch', onPress: askCamp }]);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 2 }}>
        <T variant="title2">Sport</T>
        <T variant="footnote" color={color.textMuted}>Your plan uses your sport’s words and rules from today. Your history stays as it is.</T>
      </View>
      <SportList selected={p.sport} onPick={pick} />
    </ScrollView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingTop: space.xl, paddingBottom: space.xxxl, gap: space.lg },
}));
