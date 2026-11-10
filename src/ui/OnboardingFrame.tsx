import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { track } from '../analytics/track';
import { STEPS, useDraft, type Step } from '../state/onboarding';
import { previousStep } from '../state/onboardingDraft';
import { Button } from './Button';
import { ProgressBar } from './controls';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, GUTTER, space } from './theme';

interface Props {
  step: Step;
  title: string;
  subtitle?: string;
  children: ReactNode;
  cta: string;
  onNext: () => void;
  ctaDisabled?: boolean;
  ctaLoading?: boolean;
  /** Extra content under the CTA (e.g. disclaimer). */
  below?: ReactNode;
  scroll?: boolean;
}

export function OnboardingFrame({ step, title, subtitle, children, cta, onNext, ctaDisabled, ctaLoading, below, scroll = true }: Props) {
  const index = STEPS.indexOf(step);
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
        <T variant="title" accessibilityRole="header">{title}</T>
        {subtitle ? <T variant="callout" color={color.textMuted}>{subtitle}</T> : null}
      </View>
      {children}
    </>
  );
  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.top}>
        {index > 0 ? (
          <Pressy onPress={back} accessibilityLabel="Back" style={styles.back}>
            <Icon name="chevron.left" size={20} color={color.textMuted} />
          </Pressy>
        ) : <View style={styles.back} />}
        <View style={{ flex: 1 }}>
          <ProgressBar progress={(index + 1) / STEPS.length} />
        </View>
        <T variant="caption" color={color.textFaint} tabular style={styles.count}>{index + 1}/{STEPS.length}</T>
      </View>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{body}</ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }]}>{body}</View>
      )}
      <View style={styles.footer}>
        <Button label={cta} onPress={onNext} disabled={ctaDisabled} loading={ctaLoading} />
        {below}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: GUTTER - 8, paddingTop: space.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  count: { width: 32, textAlign: 'right' },
  content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxl, gap: space.xl },
  titles: { gap: space.sm },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.sm, gap: space.md },
});
