import { describeSync } from '../../src/sync/status';

const now = Date.parse('2026-11-09T12:00:00.000Z');
const base = { lastOkAt: null, lastError: null, attempts: 0, backoffUntil: null };

describe('describeSync', () => {
  it('signed out / first backup / ok', () => {
    expect(describeSync(base, false, now).tone).toBe('muted');
    expect(describeSync(base, true, now).text).toBe('Backing up for the first time…');
    expect(describeSync({ ...base, lastOkAt: '2026-11-09T11:58:00.000Z' }, true, now)).toEqual({ text: 'Last backed up 2 min ago.', tone: 'ok' });
    expect(describeSync({ ...base, lastOkAt: '2026-11-09T11:59:50.000Z' }, true, now).text).toBe('Last backed up just now.');
    expect(describeSync({ ...base, lastOkAt: '2026-11-09T09:00:00.000Z' }, true, now).text).toBe('Last backed up 3 hours ago.');
    expect(describeSync({ ...base, lastOkAt: '2026-11-07T12:00:00.000Z' }, true, now).text).toBe('Last backed up 2 days ago.');
  });
  it('errors are plain words, never raw text', () => {
    const off = describeSync({ ...base, lastOkAt: '2026-11-09T11:00:00.000Z', lastError: 'TypeError: Network request failed', attempts: 2 }, true, now);
    expect(off.tone).toBe('warn');
    expect(off.text).toContain('offline');
    expect(off.text).not.toContain('TypeError');
    const server = describeSync({ ...base, lastError: 'permission denied for table camps', attempts: 1 }, true, now);
    expect(server.text).toBe('Not backed up yet. Couldn’t reach the backup just now. It’ll keep trying. Your training is safe on this phone.');
  });
});
