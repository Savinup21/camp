// iOS-Settings-style grouped lists: a rounded filled group, rows with a coloured icon tile, a value on the right,
// a chevron when the row opens something, hairline separators inset past the icon. Palette-aware.
import { Children, isValidElement, type ReactNode } from 'react';
import { ActionSheetIOS, StyleSheet, View } from 'react-native';
import type { SFSymbol } from 'expo-symbols';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { Pressy } from './Pressy';
import { T } from './Text';
import { color, onTint, radius, space, themed } from './theme';

export function Group({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={{ gap: space.xs }}>
      {title ? <T variant="eyebrow" color={color.textMuted} style={styles.title} accessibilityRole="header">{title}</T> : null}
      <View style={styles.group}>
        {rows.map((r, i) => (
          <View key={i}>
            {i > 0 ? <View style={styles.sep} /> : null}
            {r}
          </View>
        ))}
      </View>
      {footer ? <T variant="footnote" color={color.textMuted} style={styles.footer}>{footer}</T> : null}
    </View>
  );
}

interface RowProps {
  icon?: SFSymbol;
  /** Icon tile colour. */
  tint?: string;
  label: string;
  value?: string;
  onPress?: () => void;
  /** 'nav' shows a chevron (opens a screen or a choice); 'link' shows an arrow out (leaves the app). */
  kind?: 'nav' | 'link' | 'plain';
  destructive?: boolean;
  /** Extra content under the label row (inline controls). */
  children?: ReactNode;
  accessibilityHint?: string;
}

export function Row({ icon, tint = color.accent, label, value, onPress, kind = onPress ? 'nav' : 'plain', destructive, children, accessibilityHint }: RowProps) {
  const head = (
    <View style={styles.head}>
      {icon ? (
        <View style={[styles.tile, { backgroundColor: destructive ? color.danger : tint }]}>
          <Icon name={icon} size={15} color={onTint(destructive ? color.danger : tint)} />
        </View>
      ) : null}
      <T variant="body" style={{ flex: 1 }} color={destructive ? color.danger : color.text}>{label}</T>
      {value ? <T variant="callout" color={color.textMuted} numberOfLines={1} style={styles.value}>{value}</T> : null}
      {kind === 'nav' ? <Icon name="chevron.right" size={13} color={color.textFaint} weight="bold" /> : null}
      {kind === 'link' ? <Icon name="arrow.up.right" size={13} color={color.textFaint} weight="bold" /> : null}
    </View>
  );
  const body = (
    <>
      {head}
      {children ? <View style={[styles.below, icon ? styles.belowInset : null]}>{children}</View> : null}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressy onPress={onPress} style={styles.row} pressedStyle={{ backgroundColor: color.surfacePressed }} scaleTo={1}
      accessibilityRole={kind === 'link' ? 'link' : 'button'} accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityHint={accessibilityHint}>
      {body}
    </Pressy>
  );
}

/** Native iOS choice sheet for a single choice. Resolves the picked value, or null when cancelled. */
export function chooseOne<V extends string | number>(title: string, options: readonly { value: V; label: string }[], current?: V): Promise<V | null> {
  return new Promise((resolve) => {
    const labels = options.map((o) => (o.value === current ? `${o.label}  ✓` : o.label));
    ActionSheetIOS.showActionSheetWithOptions(
      { title, options: [...labels, 'Cancel'], cancelButtonIndex: labels.length, userInterfaceStyle: 'dark' },
      (i) => {
        if (i >= options.length) { resolve(null); return; }
        haptics.select();
        resolve(options[i].value);
      },
    );
  });
}

const styles = themed(() => ({
  title: { paddingHorizontal: space.lg },
  footer: { paddingHorizontal: space.lg },
  group: { backgroundColor: color.surface, borderRadius: radius.md, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: color.border, marginLeft: space.lg + 28 + space.md },
  row: { paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 48, justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tile: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  value: { maxWidth: '50%', textAlign: 'right' },
  below: { paddingTop: space.md, gap: space.sm },
  belowInset: { paddingLeft: 28 + space.md },
}));
