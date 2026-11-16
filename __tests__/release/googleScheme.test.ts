// eslint-disable-next-line @typescript-eslint/no-require-imports
const { googleUrlScheme } = require('../../scripts/googleScheme') as { googleUrlScheme: (id: string | undefined) => string | null };

describe('Google iOS URL scheme (D20)', () => {
  it('reverses a real iOS client id', () => {
    expect(googleUrlScheme('1234-abcDEF.apps.googleusercontent.com')).toBe('com.googleusercontent.apps.1234-abcDEF');
    expect(googleUrlScheme('  1234-abc.apps.googleusercontent.com ')).toBe('com.googleusercontent.apps.1234-abc');
  });
  it('no or malformed id → no scheme (plugin skipped, button hidden)', () => {
    expect(googleUrlScheme(undefined)).toBeNull();
    expect(googleUrlScheme('')).toBeNull();
    expect(googleUrlScheme('not-a-client-id')).toBeNull();
  });
});
