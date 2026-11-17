// Pro gate: shows what's behind it (blurred) + a clear, dismissible path to the paywall. No dark patterns.
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { DURATION } from './motion';
import { Illustration, type IllustrationName } from './illustrations';
import { Button } from './Button';
import { Card } from './controls';
import { Icon } from './Icon';
import { T } from './Text';
import { color, radius, space } from './theme';

export type PaywallSource = 'onboarding' | 'week' | 'today' | 'camp' | 'history' | 'settings' | 'nutrition' | 'food_photo';

export const openPaywall = (source: PaywallSource) => router.push({ pathname: '/paywall', params: { source } });

export function LockedCard({ title, body, source, illustration }: { title: string; body: string; source: PaywallSource; illustration?: IllustrationName }) {
  return (
    <Card style={{ gap: space.md }}>
      {illustration ? <View style={{ alignItems: 'center' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden><Illustration name={illustration} size={88} /></View> : null}
      <View style={styles.row}>
        <Icon name="lock.fill" size={16} color={color.accent} />
        <T variant="eyebrow" color={color.accent}>Pro</T>
      </View>
      <T variant="title3">{title}</T>
      <T variant="callout" color={color.textMuted}>{body}</T>
      <Button label="See Pro" onPress={() => openPaywall(source)} />
    </Card>
  );
}

/** Real content rendered behind a blur, with a LockedCard on top. */
export function BlurLock({ children, title, body, source, illustration }: { children: ReactNode; title: string; body: string; source: PaywallSource; illustration?: IllustrationName }) {
  return (
    <View style={styles.wrap}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{children}</View>
      <Animated.View entering={FadeIn.duration(DURATION.medium)} style={StyleSheet.absoluteFill}>
        <BlurView intensity={28} tint="dark" style={[StyleSheet.absoluteFill, styles.blur]} />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(DURATION.small).duration(DURATION.medium)} style={styles.over}>
        <LockedCard title={title} body={body} source={source} {...(illustration ? { illustration } : {})} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  wrap: { borderRadius: radius.lg, overflow: 'hidden' },
  blur: { borderRadius: radius.lg },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', padding: space.md },
});
