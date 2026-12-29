// Pure: the gym referral id check (Camp 2.0 §13).
/** Lower-case letters, digits and dashes, 2–40 long; anything else → null. */
export function cleanGymId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const id = raw.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{1,39}$/.test(id) ? id : null;
}
