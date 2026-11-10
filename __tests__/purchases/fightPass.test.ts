import { stackPasses } from '../../supabase/functions/_shared/stack';

const WEEKS12 = 12 * 7 * 86_400_000;

describe('Fight Pass stacking (server-side expiry)', () => {
  it('one pass = 12 weeks from purchase', () => {
    const r = stackPasses([{ id: 'a', purchase_date: '2026-11-01T00:00:00.000Z' }], 'u');
    expect(r.expiresAt).toBe(new Date(Date.parse('2026-11-01T00:00:00.000Z') + WEEKS12).toISOString());
  });
  it('a second pass bought before expiry extends from the current expiry, in purchase order', () => {
    const r = stackPasses([
      { id: 'b', purchase_date: '2026-12-01T00:00:00.000Z', store_transaction_id: 't2' },
      { id: 'a', purchase_date: '2026-11-01T00:00:00.000Z', store_transaction_id: 't1' },
    ], 'u');
    expect(r.rows.map((x) => x.transaction_id)).toEqual(['t1', 't2']);
    expect(r.expiresAt).toBe(new Date(Date.parse('2026-11-01T00:00:00.000Z') + 2 * WEEKS12).toISOString());
  });
  it('a pass bought after the last one lapsed starts fresh; none → null', () => {
    const r = stackPasses([{ id: 'a', purchase_date: '2026-01-01T00:00:00.000Z' }, { id: 'b', purchase_date: '2026-11-01T00:00:00.000Z' }], 'u');
    expect(r.expiresAt).toBe(new Date(Date.parse('2026-11-01T00:00:00.000Z') + WEEKS12).toISOString());
    expect(stackPasses([], 'u')).toEqual({ rows: [], expiresAt: null });
  });
});
