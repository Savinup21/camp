// Session names come from sessionTitle (Push / Pull / Legs / Full body A…), never the bare kind label, which
// can't tell push from pull. Today showed "Next lift: Upper" on a push/pull/legs plan because of that.
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { sessionTitle } from '../../src/ui/labels';

const root = join(__dirname, '../..');
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : [];
});

describe('session names', () => {
  it('a saved-workout session is named after the workout, except when safety made it a recovery day', () => {
    const reasons = [{ code: 'saved_workout' as const, params: { name: 'My Push Day' } }];
    expect(sessionTitle({ kind: 'upper', variant: 'push', reasons })).toBe('My Push Day');
    expect(sessionTitle({ kind: 'recovery', reasons })).toBe('Recovery');
  });

  it('sessionTitle names push, pull and legs days', () => {
    expect(sessionTitle({ kind: 'upper', variant: 'push' })).toBe('Push');
    expect(sessionTitle({ kind: 'upper', variant: 'pull' })).toBe('Pull');
    expect(sessionTitle({ kind: 'lower' })).toBe('Legs');
  });
  it('no screen names a session with kindLabel[…] (the paywall’s 3-letter week strip excepted)', () => {
    const hits = [...walk(join(root, 'app')), ...walk(join(root, 'src/ui'))]
      .filter((f) => !f.endsWith('paywall.tsx') && !f.endsWith('theme.ts'))
      .filter((f) => /kindLabel\[/.test(readFileSync(f, 'utf8')))
      .map((f) => f.slice(root.length + 1));
    expect(hits).toEqual([]);
  });
});
