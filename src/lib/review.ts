// App Store rating ask (D21): once, after the first finished lifting session — a real positive moment,
// never during onboarding. iOS decides whether to show it (and caps it at 3 a year). No-op if the module is missing.
import { track } from '../analytics/track';
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';

const KEY = 'review_asked';

export async function maybeAskForReview(completedSessions: number): Promise<void> {
  if (completedSessions < 1) return;
  try {
    const db = await getDb();
    if (await kvGet(db, KEY)) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const SR = require('expo-store-review') as typeof import('expo-store-review');
    if (!(await SR.isAvailableAsync())) return;
    await kvSet(db, KEY, new Date().toISOString());
    track('review_prompted', {});
    setTimeout(() => { void SR.requestReview().catch(() => undefined); }, 1200);
  } catch {
    // not in this build — fine
  }
}
