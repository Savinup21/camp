import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { T } from './Text';
import { color, GUTTER, space, themed } from './theme';

interface Props {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  /** Pinned bottom area (primary action). */
  footer?: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  /** Right side of the title row (e.g. settings gear). */
  accessory?: ReactNode;
  /** Pinned top area — stays put while the page scrolls. */
  pinned?: ReactNode;
}

export function Screen({ children, title, subtitle, footer, scroll = true, edges = ['top', 'bottom'], accessory, pinned }: Props) {
  const header = title ? (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <T variant="largeTitle" accessibilityRole="header" style={{ flex: 1 }}>{title}</T>
        {accessory}
      </View>
      {subtitle ? <T variant="callout" color={color.textMuted}>{subtitle}</T> : null}
    </View>
  ) : null;
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {pinned ? <View style={styles.pinned}>{pinned}</View> : null}
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic">
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }]}>{header}{children}</View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: GUTTER, paddingBottom: space.xxl, gap: space.lg },
  header: { gap: space.xs, paddingTop: space.sm, paddingBottom: space.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pinned: { paddingHorizontal: GUTTER, paddingTop: space.sm, paddingBottom: space.sm, backgroundColor: color.bg },
  footer: { paddingHorizontal: GUTTER, paddingTop: space.md, paddingBottom: space.sm, gap: space.sm, backgroundColor: color.bg },
}));
