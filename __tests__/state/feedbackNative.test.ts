// A build without the clipboard / mail-composer native modules (e.g. a dev client made before they were added)
// must not crash any screen that imports feedback.ts — Settings did. Feedback still works: it shows the address.
jest.mock('expo-clipboard', () => { throw new Error("Cannot find native module 'ExpoClipboard'"); });
jest.mock('expo-mail-composer', () => { throw new Error("Cannot find native module 'ExpoMailComposer'"); });
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));
const alert = jest.fn();
jest.mock('react-native', () => ({ Alert: { alert: (...a: unknown[]) => alert(...a) }, Platform: { Version: '18.2' } }));

it('loads without the native modules', () => {
  expect(() => require('../../src/lib/feedback')).not.toThrow();
});

it('falls back to showing the address, with no copy button it cannot honour', async () => {
  const { sendFeedback, SUPPORT_EMAIL } = require('../../src/lib/feedback') as typeof import('../../src/lib/feedback');
  await sendFeedback(false);
  expect(alert).toHaveBeenCalledTimes(1);
  const [, message, buttons] = alert.mock.calls[0] as [string, string, { text: string }[]];
  expect(message).toContain(SUPPORT_EMAIL);
  expect(buttons.map((b) => b.text)).toEqual(['Close']);
});
