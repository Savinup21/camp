import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { track } from '../analytics/track';
import { useDraft, type Step } from '../state/onboarding';
import { FIRST_STEP, previousStep, progressFor } from '../state/onboardingDraft';
import { Button } from './Button';
import { ProgressBar } from './controls';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, GUTTER, space, themed } from './theme';

/** FormX-style eyebrow: where they are, without a step count (the progress bar covers that). */
const SECTION: Record<Step, string> = {
  sport: 'Your sport', welcome: 'Welcome', why: 'About you', schedule: 'Your training', insight: 'How it works',
  experience: 'About you', goal: 'Your lifting', style: 'Your lifting', equipment: 'Your lifting', days: 'Your lifting',
  lifting: 'Your lifting', event: 'Your season', source: 'Almost done', reminders: 'Almost done', colours: 'Make it yours',
  commit: 'Your plan', account: 'Your plan', building: 'Your plan',
};

interface Props {
  step: Step;
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Omit on auto-advance screens (a single tap answers and moves on). */
  cta?: string;
  onNext?: () => void;
  /** Small top-right link, e.g. "Skip". */
  skip?: { label?: string; onPress: () => void };
  ctaDisabled?: boolean;
  ctaLoading?: boolean;
  /** Extra content under the CTA (e.g. disclaimer). */
  below?: ReactNode;
  scroll?: boolean;
}

export function OnboardingFrame({ step, title, subtitle, children, cta, onNext, ctaDisabled, ctaLoading, below, scroll = true, skip }: Props) {
  const first = step === FIRST_STEP;
  const { setStep } = useDraft();
  useEffect(() => { setStep(step); track('onboarding_step_viewed', { step }); }, [step, setStep]);
  // Resumed screens have no history: back goes to the previous step instead.
  const back = () => {
    if (router.canGoBack()) router.back();
    else { const p = previousStep(step); if (p) router.replace(`/${p}`); }
  };
  const body = (
    <>
      <View style={styles.titles}>
        <T style={styles.eyebrow}>{SECTION[step]}</T>
        <T style={styles.headline} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{title}</T>
        {subtitle ? <T variant="callout" color={color.textMuted}>{subtitle}</T> : null}
      </View>
      {children}
    </>
  );
  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.top}>
        {!first ? (
          <Pressy onPress={back} accessibilityLabel="Back" style={styles.back}>
            <Icon name="chevron.left" size={20} color={color.textMuted} />
          </Pressy>
        ) : <View style={styles.back} />}
        <View style={{ flex: 1 }}>
          <ProgressBar progress={progressFor(step)} />
        </View>
        {skip ? (
          <Pressy onPress={skip.onPress} accessibilityLabel={skip.label ?? 'Skip'} style={styles.skip}>
            <T variant="subhead" color={color.textMuted}>{skip.label ?? 'Skip'}</T>
          </Pressy>
        ) : <View style={styles.count} />}
      </View>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{body}</ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }]}>{body}</View>
      )}
      {cta || below ? (
        <View style={styles.footer}>
          {cta && onNext ? <Button label={cta} onPress={onNext} disabled={ctaDisabled} loading={ctaLoading} /> : null}
          {below}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: GUTTER - 8, paddingTop: space.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  count: { width: 44 },
  skip: { minWidth: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.xl },
  titles: { gap: space.sm },
  // FormX look (2026-12-25): accent eyebrow, big extra-bold headline.
  eyebrow: { color: color.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase' },
  headline: { color: color.text, fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.5 },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.sm, gap: space.md },
}));
