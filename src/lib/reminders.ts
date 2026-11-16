// Lifting-day reminders (D21) — the native part. expo-notifications is required lazily and every call
// no-ops if it isn't in the binary, so an older build or Expo Go never crashes.
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';
import type { ReminderSpec } from './reminderPlan';

export const REMINDER_KEY = 'reminder_time';
const CHANNEL_ID = 'lifting';

type N = typeof import('expo-notifications');
let mod: N | null | undefined;
function load(): N | null {
  if (mod !== undefined) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('expo-notifications') as N;
    mod.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
  } catch {
    mod = null;
  }
  return mod;
}

/** "HH:MM", or null when reminders are off. */
export async function getReminderTime(): Promise<string | null> {
  const v = await kvGet(await getDb(), REMINDER_KEY);
  return v && v !== 'off' ? v : null;
}

export async function setReminderTime(time: string | null): Promise<void> {
  await kvSet(await getDb(), REMINDER_KEY, time ?? 'off');
  if (!time) await cancelReminders();
}

/** Shows the iOS prompt only if the athlete hasn't answered yet. */
export async function requestReminderPermission(): Promise<boolean> {
  const n = load();
  if (!n) return false;
  try {
    const cur = await n.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    const r = await n.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: false, allowBadge: false } });
    return r.granted;
  } catch {
    return false;
  }
}

export async function cancelReminders(): Promise<void> {
  const n = load();
  if (!n) return;
  try { await n.cancelAllScheduledNotificationsAsync(); } catch { /* ignore */ }
}

/** Replace all scheduled reminders with these (rolling 7-day window, rebuilt on open / plan change). */
export async function scheduleReminders(specs: readonly ReminderSpec[]): Promise<void> {
  const n = load();
  if (!n) return;
  try {
    const perm = await n.getPermissionsAsync();
    if (!perm.granted) return;
    await n.setNotificationChannelAsync?.(CHANNEL_ID, { name: 'Lifting reminders', importance: n.AndroidImportance.DEFAULT });
    await n.cancelAllScheduledNotificationsAsync();
    for (const s of specs) {
      const [y, m, d] = s.date.split('-').map(Number) as [number, number, number];
      const when = new Date(y, m - 1, d, s.hour, s.minute, 0, 0);
      if (when.getTime() <= Date.now()) continue;
      await n.scheduleNotificationAsync({
        identifier: s.id,
        content: { title: s.title, body: s.body, data: { url: '/today' } },
        trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL_ID },
      });
    }
  } catch {
    // scheduling is best-effort
  }
}
