// Rep-string helpers. Grammar: "<n>" | "<a>-<b>", optional "s" (seconds), optional "/side".

export interface RepSpec {
  unit: 'reps' | 'sec';
  min: number;
  max: number;
  perSide: boolean;
}

export function parseReps(s: string): RepSpec {
  const perSide = s.endsWith('/side');
  const core = perSide ? s.slice(0, -5) : s;
  const unit = core.endsWith('s') ? 'sec' : 'reps';
  const body = unit === 'sec' ? core.slice(0, -1) : core;
  const parts = body.split('-').map(Number);
  const min = parts[0];
  const max = parts.length > 1 ? parts[1] : parts[0];
  if (parts.length > 2 || !Number.isFinite(min) || !Number.isFinite(max) || body === '') {
    throw new Error(`Invalid reps string: "${s}"`);
  }
  return { unit, min, max, perSide };
}

export function formatReps(r: RepSpec): string {
  const body = r.min === r.max ? `${r.min}` : `${r.min}-${r.max}`;
  return `${body}${r.unit === 'sec' ? 's' : ''}${r.perSide ? '/side' : ''}`;
}

/** Raise a rep count/range so nothing is below `floor`. Timed holds are untouched. */
export function clampMinReps(s: string, floor: number): string {
  const r = parseReps(s);
  if (r.unit === 'sec') return s;
  const min = Math.max(r.min, floor);
  return formatReps({ ...r, min, max: Math.max(r.max, min) });
}

/** Top of the rep range (reps only), else undefined. */
export function topReps(s: string): number | undefined {
  const r = parseReps(s);
  return r.unit === 'reps' ? r.max : undefined;
}

/** Ground contacts for one set of a jump prescription (per-side doubles). */
export function contactsPerSet(s: string): number {
  const r = parseReps(s);
  if (r.unit === 'sec') return 0;
  return r.max * (r.perSide ? 2 : 1);
}

/** Lower the top of the range so one set has at most `cap` contacts (min 1). */
export function capContacts(s: string, cap: number): string {
  const r = parseReps(s);
  const perSet = Math.max(1, Math.floor(cap / (r.perSide ? 2 : 1)));
  const max = Math.min(r.max, perSet);
  return formatReps({ ...r, min: Math.min(r.min, max), max });
}
