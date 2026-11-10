// Sync status in plain words for Settings (§3.7). Pure → tested.
export interface SyncStatus { lastOkAt: string | null; lastError: string | null; attempts: number; backoffUntil: string | null }

export interface SyncLine { text: string; tone: 'ok' | 'muted' | 'warn' }

function ago(fromIso: string, now: number): string {
  const min = Math.max(0, Math.round((now - Date.parse(fromIso)) / 60_000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

/** Network-ish errors read as "offline"; anything else as "couldn't reach the backup". Never raw error text. */
const isOffline = (e: string) => /network|offline|fetch|timeout|timed out|internet/i.test(e);

export function describeSync(s: SyncStatus, signedIn: boolean, now: number = Date.now()): SyncLine {
  if (!signedIn) return { text: 'Not backed up. Everything stays on this phone.', tone: 'muted' };
  const last = s.lastOkAt ? `Last backed up ${ago(s.lastOkAt, now)}.` : 'Not backed up yet.';
  if (!s.lastError) return { text: s.lastOkAt ? last : 'Backing up for the first time…', tone: s.lastOkAt ? 'ok' : 'muted' };
  const why = isOffline(s.lastError)
    ? 'You look offline — it’ll back up when you’re connected.'
    : 'Couldn’t reach the backup just now. It’ll keep trying.';
  return { text: `${last} ${why} Your training is safe on this phone.`, tone: 'warn' };
}
