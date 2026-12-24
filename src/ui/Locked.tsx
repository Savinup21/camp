// Pro gate: shows what's behind it (blurred) + a clear, dismissible path to the paywall. No dark patterns.
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { track } from '../analytics/track';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { DURATION } from './motion';
import { Illustration, type IllustrationName } from './illustrations';
import { Icon } from './Icon';
import { PRO, ProBadge, ProButton, ProSurface } from './pro';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, radius, space } from './theme';

export type PaywallSource = 'onboarding' | 'week' | 'today' | 'camp' | 'history' | 'settings' | 'nutrition' | 'food_photo' | 'summary';

export const openPaywall = (source: PaywallSource) => router.push({ pathname: '/paywall', params: { source } });

/**
 * The re-plan gate was shown (free week over: Week or Today). Renders nothing; tracks once per mount
 * (all-sports Part 10e: replan_gate_hit). The sport is added by track().
 */
export function ReplanGateSeen({ where }: { where: 'week' | 'today' }) {
  useEffect(() => { track('replan_gate_hit', { where }); }, [where]);
  return null;
}

export function LockedCard({ title, body, source, illustration }: { title: string; body: string; source: PaywallSource; illustration?: IllustrationName }) {
  return (
    <ProSurface style={[{ gap: space.md }, styles.solid]}>
      {illustration ? <View style={{ alignItems: 'center' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden><Illustration name={illustration} size={88} /></View> : null}
      <ProBadge size="md" />
      <T variant="title3">{title}</T>
      <T variant="callout" color={color.textMuted}>{body}</T>
      <ProButton label="See Pro" onPress={() => openPaywall(source)} />
    </ProSurface>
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
  // Over a blur the gold wash alone is too see-through: sit it on the app surface.
  solid: { backgroundColor: color.surface },
  wrap: { borderRadius: radius.lg, overflow: 'hidden' },
  blur: { borderRadius: radius.lg },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', padding: space.md },
});

/**
 * A quiet, specific Pro mention: one per screen, only where Pro adds to what's on screen, opens only on tap.
 * Never a countdown or fake scarcity (spec §4).
 */
export function ProNudge({ title, body, source }: { title: string; body: string; source: PaywallSource }) {
  return (
    <Pressy onPress={() => openPaywall(source)} accessibilityRole="button" accessibilityLabel={`${title}. ${body}`} accessibilityHint="Opens Camp Pro" scaleTo={0.98}>
      <ProSurface style={styles.nudge}>
        <View style={{ flex: 1, gap: 4 }}>
          <ProBadge />
          <T variant="headline">{title}</T>
          <T variant="footnote" color={color.textMuted}>{body}</T>
        </View>
        <Icon name="chevron.right" size={13} color={PRO.text} weight="bold" />
      </ProSurface>
    </Pressy>
  );
}
