// Rest ring geometry (design polish Part 1). Pure → tested.

/** Fraction of the rest still to go (1 = just started, 0 = done), from stored timestamps. Clamped to 0..1. */
export function ringFraction(now: number, start: number, end: number): number {
  const total = end - start;
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, (end - now) / total));
}
