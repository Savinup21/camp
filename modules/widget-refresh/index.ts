/**
 * widget-refresh — local Expo module: tells WidgetKit to redraw after a snapshot write
 * (src/widgets/writer.ts). FormX's module, iOS only.
 *
 * Safe by construction: requireOptionalNativeModule returns null when the native code isn't in the
 * binary (Expo Go, or a dev build made before this module existed — widgets need a rebuild, not a JS
 * reload), and every call is wrapped so a native surprise can never break the caller.
 */
import { requireOptionalNativeModule } from 'expo-modules-core';

interface WidgetRefreshNativeModule {
  reloadAllTimelines: () => void;
  reloadTimelines: (kind: string) => void;
}

function loadNative(): WidgetRefreshNativeModule | null {
  try {
    return requireOptionalNativeModule<WidgetRefreshNativeModule>('WidgetRefresh');
  } catch {
    return null;
  }
}

const native = loadNative();

/** Redraw every widget. No-op without the native module. */
export function reloadAllWidgets(): void {
  try {
    native?.reloadAllTimelines();
  } catch {
    // Best effort.
  }
}

/** Redraw widgets of one WidgetKit kind. */
export function reloadWidgetsOfKind(kind: string): void {
  try {
    native?.reloadTimelines(kind);
  } catch {
    // Best effort.
  }
}
