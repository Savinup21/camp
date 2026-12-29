// Camp 2.0 §13: gym attribution. A gym shares camp://gym/<id> (or its QR code); the id is kept on the phone and
// rides along on onboarding_completed, next to the existing App Store offer-code attribution (gym_offers).
// First-party only; nothing about the athlete goes to the gym.
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';

export { cleanGymId } from './gymId';

const KEY = 'gym_ref';

/** The first gym link wins: a later link never re-attributes the athlete. Returns the id that's kept. */
export async function saveGymRef(id: string): Promise<string> {
  const db = await getDb();
  const prev = await kvGet(db, KEY);
  if (prev) return prev;
  await kvSet(db, KEY, id);
  return id;
}

export async function gymRef(): Promise<string | null> {
  try { return await kvGet(await getDb(), KEY); } catch { return null; }
}
