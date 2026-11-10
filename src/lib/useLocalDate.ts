// The current local date that actually changes: at midnight, and whenever the app comes back to the foreground
// (a phone left overnight resumes on the new day). Screens keyed by date — the daily check-in — reset with it.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { localToday } from './ids';
import { msToMidnight } from './midnight';

export function useLocalDate(): string {
  const [date, setDate] = useState(localToday);
  useEffect(() => {
    const refresh = () => setDate(localToday());
    let timer = setTimeout(function tick() { refresh(); timer = setTimeout(tick, msToMidnight()); }, msToMidnight());
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refresh(); });
    return () => { clearTimeout(timer); sub.remove(); };
  }, []);
  return date;
}
