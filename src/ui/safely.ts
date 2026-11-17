// Run a user action; if it throws, tell the athlete in plain words instead of failing silently.
import { Alert } from 'react-native';
import { haptics } from './haptics';

export async function safely<T>(what: string, fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn();
  } catch {
    haptics.warning();
    Alert.alert(`Couldn’t ${what}`, 'Nothing else was lost. Try again — if it keeps happening, close the app fully and reopen it.');
    return undefined;
  }
}
