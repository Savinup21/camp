import { router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { getSport } from '../../src/sports';
import { Illustration } from '../../src/ui/illustrations';
import { APP_NAME, APP_PROMISE, DISCLAIMER } from '../../src/config';
import { sportFill } from '../../src/sports/tokens';
import { useDraft } from '../../src/state/onboarding';
import { Icon } from '../../src/ui/Icon';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { welcomePromise } from '../../src/ui/sportCopy';
import { T } from '../../src/ui/Text';
import { color, LINE, radius, space, themed } from '../../src/ui/theme';
import type { SFSymbol } from 'expo-symbols';

/** Token templates, filled with the sport picked on the screen before (all-sports Part 2: sport comes first). */
const POINTS: { icon: SFSymbol; text: string }[] = [
  { icon: 'calendar.badge.clock', text: 'Heavy lifting lands away from {hard}.' },
  { icon: 'gauge.with.dots.needle.33percent', text: 'A 10-second check-in adjusts today when you’re beat up.' },
  { icon: 'flag.checkered', text: '{Block} mode builds strength → power → taper toward your date.' },
];

export default function Welcome() {
  const { draft } = useDraft();
  const t = (s: string) => sportFill(s, draft.sport);
  const { fontScale } = useWindowDimensions();
  const art = Math.round(96 / Math.min(2, Math.max(1, fontScale))); // shrinks as text grows (Dynamic Type)
  return (
    <OnboardingFrame
      step="welcome"
      title={APP_NAME}
      subtitle={draft.sport ? welcomePromise(draft.sport) : APP_PROMISE}
      cta="Get started"
      onNext={() => router.push('/why')}
      below={<T variant="caption" color={color.textFaint} center>{DISCLAIMER}</T>}
    >
      <View style={{ alignItems: 'center' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Illustration name="sport" size={art} variant={draft.sport ? getSport(draft.sport).theme.illustrationId : null} />
      </View>
      <View style={styles.points}>
        {POINTS.map((p) => (
          <View key={p.text} style={styles.point}>
            <View style={styles.iconWrap}><Icon name={p.icon} size={20} color={color.accent} /></View>
            <T variant="callout" style={{ flex: 1 }}>{t(p.text)}</T>
          </View>
        ))}
      </View>
      <T variant="footnote" color={color.textMuted}>
        {t('Built for athletes who lift 2–6 days a week around their {session}. Takes about a minute to set up.')}
      </T>
    </OnboardingFrame>
  );
}

const styles = themed(() => ({
  points: { gap: space.lg, paddingTop: space.md },
  point: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  iconWrap: { width: 40, height: 40, borderRadius: radius.md, borderWidth: LINE, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' },
}));
