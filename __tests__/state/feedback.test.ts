// B6: feedback body carries only app version, iOS version and Pro status.
jest.mock('expo-clipboard', () => ({}));
jest.mock('expo-constants', () => ({}));
jest.mock('expo-mail-composer', () => ({}));
jest.mock('react-native', () => ({ Alert: {}, Platform: {} }));
import { feedbackBody, SUPPORT_EMAIL } from '../../src/lib/feedback';

it('body: version, iOS, Pro — nothing else', () => {
  const b = feedbackBody({ appVersion: '1.0.0', osVersion: '18.2', pro: true });
  expect(b).toContain('App version: 1.0.0');
  expect(b).toContain('iOS: 18.2');
  expect(b).toContain('Pro: yes');
  expect(b.split('\n').filter((l) => l.includes(':'))).toHaveLength(3);
  expect(SUPPORT_EMAIL).toMatch(/^[^@\s]+@[^@\s]+$/);
});
