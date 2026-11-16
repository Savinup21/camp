// Send feedback (B6): mail composer to support, prefilled with app version, iOS version and Pro status only —
// no user id, no logs, no health data. No mail account on the phone → show the address with a Copy button.
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import * as MailComposer from 'expo-mail-composer';
import { Alert, Platform } from 'react-native';
import { LINKS } from '../config';

export const SUPPORT_EMAIL = LINKS.support.replace(/^mailto:/, '');

/** Pure → tested. */
export function feedbackBody(info: { appVersion: string; osVersion: string; pro: boolean }): string {
  return `\n\n\n—\nApp version: ${info.appVersion}\niOS: ${info.osVersion}\nPro: ${info.pro ? 'yes' : 'no'}`;
}

export async function sendFeedback(pro: boolean): Promise<void> {
  const body = feedbackBody({ appVersion: Constants.expoConfig?.version ?? 'unknown', osVersion: String(Platform.Version), pro });
  let canMail = false;
  try { canMail = await MailComposer.isAvailableAsync(); } catch { canMail = false; }
  if (canMail) {
    try { await MailComposer.composeAsync({ recipients: [SUPPORT_EMAIL], subject: 'Camp feedback', body }); return; } catch { /* fall through */ }
  }
  Alert.alert('Send us feedback', `Mail isn’t set up on this phone. Email us at ${SUPPORT_EMAIL}.`, [
    { text: 'Close', style: 'cancel' },
    { text: 'Copy email', onPress: () => { void Clipboard.setStringAsync(SUPPORT_EMAIL); } },
  ]);
}
