// Send feedback (B6): mail composer to support, prefilled with app version, iOS version and Pro status only —
// no user id, no logs, no health data. No mail account on the phone → show the address with a Copy button.
// The clipboard and mail-composer native modules are loaded lazily (like reminders / review / Google sign-in):
// a build that predates them must not crash every screen that imports this file. Without them, the address shows.
import Constants from 'expo-constants';
import { Alert, Platform } from 'react-native';
import { LINKS } from '../config';

export const SUPPORT_EMAIL = LINKS.support.replace(/^mailto:/, '');

type Mail = typeof import('expo-mail-composer');
type Clip = typeof import('expo-clipboard');

/** The module, or null when this build doesn't contain its native side. */
function optional<M>(load: () => M): M | null {
  try { return load(); } catch { return null; }
}

/** Pure → tested. */
export function feedbackBody(info: { appVersion: string; osVersion: string; pro: boolean }): string {
  return `\n\n\n—\nApp version: ${info.appVersion}\niOS: ${info.osVersion}\nPro: ${info.pro ? 'yes' : 'no'}`;
}

export async function sendFeedback(pro: boolean): Promise<void> {
  const body = feedbackBody({ appVersion: Constants.expoConfig?.version ?? 'unknown', osVersion: String(Platform.Version), pro });
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mail = optional(() => require('expo-mail-composer') as Mail);
  let canMail = false;
  try { canMail = mail ? await mail.isAvailableAsync() : false; } catch { canMail = false; }
  if (mail && canMail) {
    try { await mail.composeAsync({ recipients: [SUPPORT_EMAIL], subject: 'Camp feedback', body }); return; } catch { /* fall through */ }
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const clip = optional(() => require('expo-clipboard') as Clip);
  Alert.alert('Send us feedback', `Mail isn’t set up on this phone. Email us at ${SUPPORT_EMAIL}.`, [
    { text: 'Close', style: 'cancel' },
    ...(clip ? [{ text: 'Copy email', onPress: () => { void clip.setStringAsync(SUPPORT_EMAIL).catch(() => undefined); } }] : []),
  ]);
}
