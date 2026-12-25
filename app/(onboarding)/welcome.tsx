// Welcome (FormX look, 2026-12-25): the product shown, not described — a sample week for the sport they just
// picked assembles row by row: heavy legs land away from the hard days, the day before a hard day stays light.
// Replaces the old Camp screen (sport illustration + bullet list).
import { router } from 'expo-router';
import { Platform, View } from 'react-native';
import Animated, { FadeInDown, FadeIn, useReducedMotion } from 'react-native-reanimated';
import { APP_NAME, APP_PROMISE, DISCLAIMER } from '../../src/config';
import { getSport } from '../../src/sports';
import { sportFill } from '../../src/sports/tokens';
import { useDraft } from '../../src/state/onboarding';
import { OnboardingFrame } from '../../src/ui/OnboardingFrame';
import { welcomePromise } from '../../src/ui/sportCopy';
import { T } from '../../src/ui/Text';
import { color, intensityColor, radius, space, themed } from '../../src/ui/theme';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

type Row = { day: string; what: string; tag?: 'hard' | 'heavy' | 'light' | 'rest' };
/** The same rules the planner applies, on a typical week (sport words filled in). */
const WEEK: Row[] = [
  { day: 'MON', what: 'Upper body lift' },
  { day: 'TUE', what: '{Session}', tag: 'hard' },
  { day: 'WED', what: 'Lower body lift', tag: 'heavy' },
  { day: 'THU', what: '{Session}' },
  { day: 'FRI', what: 'Short, light lift', tag: 'light' },
  { day: 'SAT', what: '{Session}', tag: 'hard' },
  { day: 'SUN', what: 'Rest', tag: 'rest' },
];
const TAG: Record<NonNullable<Row['tag']>, string> = { hard: 'HARD', heavy: 'HEAVY LEGS', light: 'LIGHT', rest: 'REST' };

function WeekDemo({ sport }: { sport: Parameters<typeof sportFill>[1] }) {
  const reduced = useReducedMotion();
  const t = (s: string) => sportFill(s, sport);
  const tagColor = (tag: Row['tag']) => (tag === 'hard' ? intensityColor.hard : tag === 'heavy' ? color.accent : color.textFaint);
  return (
    <View style={styles.card} accessible accessibilityLabel={t('A sample week: heavy legs on Wednesday, away from hard {session} on Tuesday and Saturday; Friday stays light.')}>
      <View style={styles.cardHead}>
        <T style={styles.cardEyebrow}>{sport ? `YOUR WEEK · ${getSport(sport).displayName.toUpperCase()}` : 'YOUR WEEK'}</T>
        <View style={styles.dot} />
      </View>
      {WEEK.map((r, i) => (
        <Animated.View key={r.day} entering={(reduced ? FadeIn : FadeInDown).delay(reduced ? 0 : 120 + i * 90).duration(320)} style={styles.row}>
          <T style={styles.day}>{r.day}</T>
          <T variant="subhead" style={{ flex: 1, fontWeight: r.tag === 'rest' ? '400' : '600' }} color={r.tag === 'rest' ? color.textFaint : color.text} numberOfLines={1}>
            {t(r.what)}
          </T>
          {r.tag && r.tag !== 'rest' ? <T style={[styles.tag, { color: tagColor(r.tag), borderColor: tagColor(r.tag) }]}>{TAG[r.tag]}</T> : null}
        </Animated.View>
      ))}
    </View>
  );
}

export default function Welcome() {
  const { draft } = useDraft();
  const t = (s: string) => sportFill(s, draft.sport);
  return (
    <OnboardingFrame
      step="welcome"
      title={APP_NAME}
      subtitle={draft.sport ? welcomePromise(draft.sport) : APP_PROMISE}
      cta="Get started"
      onNext={() => router.push('/why')}
      below={<T variant="caption" color={color.textFaint} center>{DISCLAIMER}</T>}
    >
      <WeekDemo sport={draft.sport} />
      <T variant="footnote" color={color.textMuted}>
        {t('A 10-second check-in moves today’s lifting when you’re beat up. Takes about a minute to set up.')}
      </T>
    </OnboardingFrame>
  );
}

const styles = themed(() => ({
  card: { borderRadius: radius.lg, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, padding: space.lg, gap: 2 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: space.sm },
  cardEyebrow: { fontFamily: MONO, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, color: color.textMuted },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.success },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 36 },
  day: { width: 36, fontFamily: MONO, fontSize: 12, fontWeight: '700', color: color.textFaint },
  tag: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, borderWidth: 1, borderRadius: radius.sm - 4, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
}));
