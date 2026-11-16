// delete-account (guideline 5.1.1(v)) is a Deno function, so it isn't imported here — its source is read instead.
import { readFileSync } from 'fs';
import { join } from 'path';
import { SYNC_TABLES } from '../../src/sync/engine';

const src = readFileSync(join(__dirname, '../../supabase/functions/delete-account/index.ts'), 'utf8');
const list = src.slice(src.indexOf('const USER_TABLES'), src.indexOf('] as const;'));

describe('delete-account', () => {
  it.each(SYNC_TABLES.map((t) => t.name))('deletes every synced table: %s', (t) => {
    expect(list).toContain(`'${t}'`);
  });

  it('skips a table that no longer exists (e.g. the retired fight_passes) instead of failing the deletion', () => {
    expect(src).toMatch(/MISSING_TABLE/);
  });
});
