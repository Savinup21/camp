// RevenueCat setup must never crash or leave an unhandled rejection: in Expo Go there is no native store
// (the SDK rejects with "Invalid API key ... inside Expo Go"), and the app must keep running without purchases.
jest.mock('../../src/lib/env', () => ({ ENV: { revenueCatIosKey: 'appl_test' }, hasRevenueCat: true }));
const configure = jest.fn();
jest.mock('react-native-purchases', () => ({ __esModule: true, default: { configure: (...a: unknown[]) => configure(...a) } }));
let env = 'standalone';
jest.mock('expo-constants', () => ({ __esModule: true, default: { get executionEnvironment() { return env; } } }));

beforeEach(() => { jest.resetModules(); configure.mockReset(); env = 'standalone'; });
const load = () => require('../../src/purchases') as typeof import('../../src/purchases');

it('skips RevenueCat entirely in Expo Go', () => {
  env = 'storeClient';
  const p = load();
  p.configurePurchases(null);
  expect(configure).not.toHaveBeenCalled();
  expect(p.purchasesReady()).toBe(false);
});

it('a synchronous throw is caught and purchases stay off', () => {
  configure.mockImplementation(() => { throw new Error('Invalid API key'); });
  const p = load();
  expect(() => p.configurePurchases(null)).not.toThrow();
  expect(p.purchasesReady()).toBe(false);
});

it('a rejected promise is caught (no unhandled rejection) and purchases stay off', async () => {
  configure.mockImplementation(() => Promise.reject(new Error('Invalid API key')));
  const p = load();
  p.configurePurchases(null);
  await new Promise((r) => setTimeout(r, 0));
  expect(p.purchasesReady()).toBe(false);
});

it('configures normally in a real build', () => {
  const p = load();
  p.configurePurchases('u1');
  expect(configure).toHaveBeenCalledWith({ apiKey: 'appl_test', appUserID: 'u1' });
  expect(p.purchasesReady()).toBe(true);
});
