// Keeps the home-screen nutrition widget in step with the Fuel tab (FormX's widget sync, 2026-12-27): writes
// the snapshot whenever the data, Pro status or palette changes (debounced), on leaving the app, and on
// returning (a new day). Renders nothing.
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { nowIso } from '../db/driver';
import { localToday } from '../lib/ids';
import { nutritionDay } from '../nutrition/day';
import { usePro } from '../purchases/ProProvider';
import { color } from '../ui/theme';
import { buildWidgetSnapshot } from '../widgets/snapshot';
import { writeWidgetSnapshot } from '../widgets/writer';
import { useApp } from './AppData';

const DEBOUNCE_MS = 800;

export function WidgetSync() {
  const { data } = useApp();
  const { pro } = usePro();
  const latest = useRef({ data, pro });
  latest.current = { data, pro };

  useEffect(() => {
    const write = () => {
      const { data: d, pro: p } = latest.current;
      const today = localToday();
      let day = null;
      try {
        day = d.profile ? nutritionDay(d, today, today) : null;
      } catch {
        return; // never let the widget break the app
      }
      void writeWidgetSnapshot(buildWidgetSnapshot({ date: today, updatedAt: nowIso(), day, pro: p, palette: { ...color } }));
    };
    const t = setTimeout(write, DEBOUNCE_MS);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'background' || s === 'active') write(); });
    return () => { clearTimeout(t); sub.remove(); };
  }, [data, pro]);

  return null;
}
