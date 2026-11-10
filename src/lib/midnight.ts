/** ms until the next local midnight (+1 s so the new date is unambiguous). Pure → tested. */
export function msToMidnight(now: Date = new Date()): number {
  const next = new Date(now);
  next.setHours(24, 0, 1, 0);
  return next.getTime() - now.getTime();
}
